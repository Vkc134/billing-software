import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, TextField, Typography, Paper } from '@mui/material';

export default function MobileEntry() {
  const [mobile, setMobile] = useState('');
  const navigate = useNavigate();

  const handleNext = (e) => {
    e.preventDefault();
    if (mobile.length === 10) {
      navigate('/signup', { state: { mobile } });
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#e0f7fa', p: 2 }}>
      <Paper sx={{ p: 5, maxWidth: 400, width: '100%', borderRadius: 3, boxShadow: 3 }}>
        <Typography variant="h5" align="center" gutterBottom>Enter Mobile Number</Typography>
        <form onSubmit={handleNext}>
          <TextField label="Mobile Number" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} fullWidth required margin="normal" inputProps={{ maxLength: 10 }} />
          <Button type="submit" variant="contained" color="primary" fullWidth sx={{ mt: 3, py: 1.5 }} disabled={mobile.length !== 10}>
            Next
          </Button>
        </form>
      </Paper>
    </Box>
  );
}
