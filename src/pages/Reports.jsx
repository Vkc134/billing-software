import React from 'react';
import { Container, Typography, Box, Card, CardContent, Fade } from '@mui/material';
import AssessmentIcon from '@mui/icons-material/Assessment';

export default function Reports() {
  return (
    <Fade in timeout={400}>
      <Container maxWidth="lg">
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 4, gap: 2 }}>
          <Box
            sx={{
              bgcolor: 'primary.main',
              color: 'white',
              p: 1.5,
              borderRadius: 2,
              display: 'flex'
            }}
          >
            <AssessmentIcon />
          </Box>
          <Box>
            <Typography variant="h5" fontWeight={700}>
              Reports
            </Typography>
            <Typography variant="body2" color="text.secondary">
              View analytics and generate reports
            </Typography>
          </Box>
        </Box>

        <Card
          elevation={0}
          sx={{
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider'
          }}
        >
          <CardContent sx={{ p: 4, textAlign: 'center' }}>
            <AssessmentIcon sx={{ fontSize: 64, color: 'text.secondary', opacity: 0.3, mb: 2 }} />
            <Typography variant="h6" color="text.secondary">
              Reports and analytics coming soon
            </Typography>
          </CardContent>
        </Card>
      </Container>
    </Fade>
  );
}
