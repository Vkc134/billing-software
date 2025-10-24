import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./Layout.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Products from "./pages/Products.jsx";
import Invoices from "./pages/Invoices.jsx";
import Expenses from "./pages/Expenses.jsx";
import Customers from "./pages/Customers.jsx";
import Suppliers from "./pages/Suppliers.jsx";
import Reports from "./pages/Reports.jsx";

function RoleRoute({ children, allowedRoles }) {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  if (!token) return <Navigate to="/" replace />;
  if (!allowedRoles.includes(role)) return <Navigate to="/common-page" replace />;
  return children;
}

function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          {/* Admin only routes */}
          <Route
            path="/dashboard"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <Dashboard />
              </RoleRoute>
            }
          />
          <Route
            path="/products"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <Products />
              </RoleRoute>
            }
          />
          <Route
            path="/expenses"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <Expenses />
              </RoleRoute>
            }
          />
          <Route
            path="/suppliers"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <Suppliers />
              </RoleRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <Reports />
              </RoleRoute>
            }
          />

          {/* Admin + User routes */}
          <Route
            path="/invoices"
            element={
              <RoleRoute allowedRoles={["admin", "user"]}>
                <Invoices />
              </RoleRoute>
            }
          />
          <Route
            path="/customers"
            element={
              <RoleRoute allowedRoles={["admin", "user"]}>
                <Customers />
              </RoleRoute>
            }
          />

          <Route
            path="/common-page"
            element={<div style={{ padding: 20 }}>You have limited access</div>}
          />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
