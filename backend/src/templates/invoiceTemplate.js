export const generateInvoiceTemplate = (invoice) => {
  return {
    pageMargins: [25, 25, 25, 40],

    content: [
      // ====== HEADER (Company Info + Logo) ======
      {
        table: {
          widths: ["*", 120],
          body: [
            [
              {
                stack: [
                  { text: "SRI RAMA FASHIONS", style: "header" },
                  { text: "Beside Reliance Trends,", style: "address" },
                  { text: "Opp. LIC Office,", style: "address" },
                  { text: "Boduppal, HYD-500039", style: "address" },
                  { text: "GSTIN: 36APQPT5927S1ZN", style: "address" },
                  { text: "Ph: 040-27257288 / 94409257288", style: "address" },
                ],
              },
              {
                stack: [
                  { text: "JUST FOR U", style: "subHeader" },
                  invoice.logo
                    ? { image: invoice.logo, width: 70, alignment: "center", margin: [0, 5, 0, 0] }
                    : { text: "" },
                ],
                alignment: "center",
              },
            ],
          ],
        },
        layout: "boxed",
        margin: [0, 0, 0, 8],
      },

      // ====== CASH BILL TITLE ======
      { text: "CASH BILL", style: "billTitle" },

      // ====== BILL INFO ======
      {
        table: {
          widths: ["*", "*"],
          body: [
            [
              { text: `Bill No: ${invoice.billNo}`, style: "small" },
              { text: `Date: ${new Date(invoice.createdAt).toLocaleDateString()}`, alignment: "right", style: "small" },
            ],
            [
              { text: `Cash Memo: ${invoice.cashMemo || "-"}`, style: "small" },
              { text: `POS ID: ${invoice.posId || "-"}`, alignment: "right", style: "small" },
            ],
            [
              { text: `Customer: ${invoice.customerName}`, style: "small" },
              { text: `Mobile No: ${invoice.mobileNo}`, alignment: "right", style: "small" },
            ],
          ],
        },
        layout: "lightBox",
        margin: [0, 0, 0, 12],
      },

      // ====== ITEMS TABLE ======
      {
        table: {
          headerRows: 1,
          widths: [30, 70, 60, "*", 40, 60, 70],
          body: [
            [
              { text: "S.No", style: "tableHeader" },
              { text: "Item Code", style: "tableHeader" },
              { text: "HSN", style: "tableHeader" },
              { text: "Particulars", style: "tableHeader" },
              { text: "Qty", style: "tableHeader" },
              { text: "Rate", style: "tableHeader" },
              { text: "Amount", style: "tableHeader" },
            ],
            ...invoice.items.map((item, i) => [
              i + 1,
              item.itemCode || "-",
              item.hsn || "-",
              item.particulars,
              item.qty,
              { text: item.rate.toFixed(2), alignment: "right" },
              { text: item.amount.toFixed(2), alignment: "right" },
            ]),
          ],
        },
        layout: "lightBox",
        margin: [0, 0, 0, 12],
      },

      // ====== GST DETAILS ======
      {
        table: {
          headerRows: 1,
          widths: ["*", "auto", "auto", "auto"],
          body: [
            [
              { text: "TAX %", style: "tableHeader" },
              { text: "Taxable Value", style: "tableHeader" },
              { text: "CGST", style: "tableHeader" },
              { text: "SGST", style: "tableHeader" },
            ],
            ...invoice.gst.map((t) => [
              t.tax,
              { text: t.taxableValue.toFixed(2), alignment: "right" },
              { text: t.cgst.toFixed(2), alignment: "right" },
              { text: t.sgst.toFixed(2), alignment: "right" },
            ]),
          ],
        },
        layout: "lightBox",
        margin: [0, 0, 0, 12],
      },

      // ====== NET AMOUNT ======
      {
        table: {
          widths: ["*", "auto"],
          body: [
            [
              { text: `Net Amount (in words): ${invoice.netAmountInWords}`, italics: true, style: "small" },
              { text: `₹${invoice.netAmount.toFixed(2)}`, style: "total" },
            ],
          ],
        },
        layout: "lightBox",
        margin: [0, 0, 0, 12],
      },

      // ====== TERMS & CONDITIONS ======
      {
        table: {
          widths: ["*"],
          body: [
            [
              {
                stack: [
                  { text: "Terms & Conditions:", bold: true, margin: [0, 0, 0, 2] },
                  {
                    ul: [
                      "Goods once sold will not be taken back. Soiled or altered pieces will not be exchanged.",
                      "Excludes Innerwear, Accessories, Toys, NO EXCHANGE & NO REFUND ON TOYS.",
                      "Any disputes subject to HYDERABAD jurisdiction only.",
                    ],
                    fontSize: 8,
                  },
                ],
              },
            ],
          ],
        },
        layout: "lightBox",
        margin: [0, 0, 0, 20],
      },

      // ====== SIGNATURE ======
      {
        table: {
          widths: ["*", 150],
          body: [
            [
              { text: "", border: [false, false, false, false] },
              {
                stack: [
                  { text: "", margin: [0, 20, 0, 20] },
                  { text: "Authorised Signature", alignment: "center" },
                ],
              },
            ],
          ],
        },
        layout: "lightBox",
      },
    ],

    // ====== FOOTER ======
    footer: (currentPage, pageCount) => ({
      text: `Page ${currentPage} of ${pageCount}`,
      alignment: "right",
      margin: [0, 0, 25, 0],
      fontSize: 8,
    }),

    // ====== STYLES ======
    styles: {
      header: { fontSize: 16, bold: true },
      subHeader: { fontSize: 12, bold: true },
      billTitle: { fontSize: 12, bold: true, alignment: "center", margin: [0, 6, 0, 12] },
      address: { fontSize: 8, margin: [0, 1, 0, 0] },
      small: { fontSize: 9 },
      tableHeader: { bold: true, fontSize: 9, alignment: "center" },
      total: { fontSize: 12, bold: true, alignment: "right" },
    },

    defaultStyle: { fontSize: 9 },

    // ====== CUSTOM TABLE LAYOUTS ======
    layout: {
      boxed: {
        hLineWidth: () => 1,
        vLineWidth: () => 1,
        hLineColor: () => "#000",
        vLineColor: () => "#000",
      },
      lightBox: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => "#444",
        vLineColor: () => "#444",
      },
    },
  };
};
