// Professional, single-row, ordered invoice template (pdfmake)
export const generateInvoiceTemplate = (invoice) => {
  const toNum = (v) => (typeof v === 'number' ? v : Number(v || 0));
  const fmt = (n) => Number(n || 0).toFixed(2);

  const items = invoice.items || [];
  const gst = invoice.gst || [];

  const subtotal = items.reduce((s, it) => s + (toNum(it.amount) || toNum(it.qty) * toNum(it.rate) || 0), 0);
  const discount = toNum(invoice.discount || 0);
  const taxTotal = gst.reduce((s, g) => s + toNum(g.cgst || 0) + toNum(g.sgst || 0), 0);
  const preRound = subtotal - discount + taxTotal;
  const netAmount = toNum(invoice.netAmount ?? preRound);
  const roundOff = Number((netAmount - preRound).toFixed(2));

  // helper for customer/meta cell: compact multi-line
  const metaLeft = [
    { text: `Customer: ${invoice.customerName || 'Walk-in'}`, style: 'metaValue' },
    { text: `Mobile: ${invoice.mobileNo || '-'}`, style: 'metaValue' },
  ];

  const metaRight = [
    {
      columns: [
        { width: 'auto', text: 'Bill No:', style: 'metaLabel' },
        { width: '*', text: invoice.billNo || '-', style: 'metaValue', alignment: 'right' },
      ],
    },
    {
      columns: [
        { width: 'auto', text: 'Date:', style: 'metaLabel' },
        { width: '*', text: invoice.createdAt ? new Date(invoice.createdAt).toLocaleString() : '-', style: 'metaValue', alignment: 'right' },
      ],
    },
    {
      columns: [
        { width: 'auto', text: 'POS ID:', style: 'metaLabel' },
        { width: '*', text: invoice.posId || '-', style: 'metaValue', alignment: 'right' },
      ],
    },
  ];

  return {
    pageSize: 'A4',
    pageMargins: [28, 28, 28, 36],
    content: [
      // HEADER (single row)
      {
        columns: [
          {
            width: 120,
            stack: [
              invoice.logo ? { image: invoice.logo, width: 110 } : { text: '' },
            ],
          },
          {
            width: '*',
            stack: [
              { text: invoice.companyName || 'SRI RAMA FASHIONS', style: 'companyName' },
              { text: invoice.addressLine1 || 'Beside Reliance Trends, Opp. LIC Office', style: 'companyAddress' },
              { text: `${invoice.city || 'Boduppal'} • ${invoice.pincode || '500039'}`, style: 'companyAddress' },
              { text: `GSTIN: ${invoice.gstin || '36APQPT5927S1ZN'}`, style: 'companyAddress' },
            ],
            margin: [8, 0, 0, 0],
          },
          {
            width: 160,
            stack: [
              { text: invoice.title || 'CASH BILL', style: 'billTitle', alignment: 'right' },
              invoice.qrImage ? { image: invoice.qrImage, width: 72, alignment: 'right', margin: [0, 6, 0, 0] } : { text: '' },
            ],
          },
        ],
        columnGap: 8,
        margin: [0, 0, 0, 10],
      },

      // SINGLE META ROW (compact — customer + bill meta on same horizontal band)
      {
        columns: [
          {
            width: '*',
            stack: metaLeft,
            margin: [0, 0, 0, 6],
          },
          {
            width: 260,
            stack: metaRight,
            margin: [0, 0, 0, 6],
          },
        ],
        columnGap: 12,
      },

      // ITEMS TABLE (single table, clean)
      {
        table: {
          headerRows: 1,
          widths: [28, 90, 50, '*', 40, 75, 85],
          body: [
            [
              { text: 'S.No', style: 'tableHeader' },
              { text: 'Item Code', style: 'tableHeader' },
              { text: 'HSN', style: 'tableHeader' },
              { text: 'Description', style: 'tableHeader' },
              { text: 'Qty', style: 'tableHeader' },
              { text: 'Rate', style: 'tableHeader' },
              { text: 'Amount', style: 'tableHeader' },
            ],
            ...(items.length
              ? items.map((it, idx) => [
                  { text: String(idx + 1), style: 'tableCell' },
                  { text: it.itemCode || '-', style: 'tableCell' },
                  { text: it.hsn || '-', style: 'tableCell' },
                  { text: it.particulars || it.description || '-', style: 'tableCell' },
                  { text: it.qty || '1', style: 'tableCell', alignment: 'center' },
                  { text: fmt(it.rate || it.price || 0), style: 'tableCell', alignment: 'right' },
                  { text: fmt(it.amount || (toNum(it.qty) * toNum(it.rate)) || 0), style: 'tableCell', alignment: 'right' },
                ])
              : [[{ text: 'No items', colSpan: 7, alignment: 'center' }, {}, {}, {}, {}, {}, {}]]),
          ],
        },
        layout: {
          hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0.6 : 0.35),
          vLineWidth: () => 0.35,
          hLineColor: () => '#e6e6e6',
          vLineColor: () => '#e6e6e6',
          paddingLeft: () => 6,
          paddingRight: () => 6,
        },
        margin: [0, 0, 0, 12],
      },

      // SUMMARY (single box to the right)
      {
        columns: [
          { width: '*', text: '' },
          {
            width: 260,
            table: {
              widths: ['*', 'auto'],
              body: [
                [{ text: 'Subtotal', style: 'summaryLabel' }, { text: `₹ ${fmt(subtotal)}`, style: 'summaryValue' }],
                ...(discount ? [[{ text: 'Discount', style: 'summaryLabel' }, { text: `- ₹ ${fmt(discount)}`, style: 'summaryValue' }]] : []),
                ...gst.map((g) => [{ text: `Tax @ ${g.tax}%`, style: 'summaryLabel' }, { text: `₹ ${fmt(toNum(g.cgst || 0) + toNum(g.sgst || 0))}`, style: 'summaryValue' }]),
                [{ text: 'Round Off', style: 'summaryLabel' }, { text: `₹ ${fmt(roundOff)}`, style: 'summaryValue' }],
                [{ text: 'Grand Total', style: 'grandTotalLabel' }, { text: `₹ ${fmt(netAmount)}`, style: 'grandTotalValue' }],
              ],
            },
            layout: { hLineWidth: () => 0, vLineWidth: () => 0 },
            margin: [0, 0, 0, 12],
          },
        ],
        columnGap: 10,
      },

      // AMOUNT IN WORDS
      { text: `Amount (in words): ${invoice.netAmountInWords || ''}`, italics: true, style: 'small', margin: [0, 0, 0, 12] },

      // TERMS + SIGNATURE (single band)
      {
        columns: [
          {
            width: '*',
            text:
              invoice.terms ||
              'Goods once sold will not be taken back. Soiled/altered pieces will not be exchanged. Disputes subject to Hyderabad jurisdiction only.',
            fontSize: 8,
          },
          {
            width: 220,
            stack: [
              { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 160, y2: 0, lineWidth: 0.6 }] },
              { text: 'Authorised Signature', alignment: 'center', margin: [0, 6, 0, 0], fontSize: 9 },
            ],
          },
        ],
      },
    ],

    footer: (currentPage, pageCount) => ({
      columns: [
        { text: invoice.footerNote || 'This is a computer generated invoice.', style: 'footerLeft' },
        { text: `Page ${currentPage} of ${pageCount}`, alignment: 'right', style: 'footerRight' },
      ],
      margin: [28, 0, 28, 10],
      fontSize: 8,
    }),

    styles: {
      companyName: { fontSize: 16, bold: true, color: '#111' },
      companyAddress: { fontSize: 9, color: '#444' },
      billTitle: { fontSize: 14, bold: true, color: '#222' },
      metaLabel: { fontSize: 9, color: '#666' },
      metaValue: { fontSize: 9, bold: true },
      tableHeader: { bold: true, fontSize: 9, fillColor: '#fafafa', alignment: 'center' },
      tableCell: { fontSize: 9 },
      summaryLabel: { fontSize: 9, color: '#444' },
      summaryValue: { fontSize: 10, alignment: 'right' },
      grandTotalLabel: { fontSize: 11, bold: true },
      grandTotalValue: { fontSize: 13, bold: true, alignment: 'right' },
      small: { fontSize: 8, color: '#333' },
      footerLeft: { fontSize: 8, color: '#666' },
      footerRight: { fontSize: 8, color: '#666' },
    },

    defaultStyle: { fontSize: 9 },
  };
};
