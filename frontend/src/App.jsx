import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';

import PatientDashboard from './pages/patient/Dashboard';
import BookAppointment from './pages/patient/BookAppointment';
import MyAppointments from './pages/patient/MyAppointments';
import PatientHistory from './pages/patient/History';
import PatientProfile from './pages/patient/Profile';
import PatientExercises from './pages/patient/Exercises';

import AdminDashboard from './pages/admin/Dashboard';
import ManageSlots from './pages/admin/ManageSlots';
import Patients from './pages/admin/Patients';
import PatientDetail from './pages/admin/PatientDetail';
import AllAppointments from './pages/admin/AllAppointments';
import EditLandingPage from './pages/admin/EditLandingPage';
import Inventory from './pages/admin/Inventory';
import Billing from './pages/admin/Billing';
import MyBills from './pages/patient/Bills';
import AdminExercises from './pages/admin/Exercises';

function PrivateRoute({ children, role }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen" role="status" aria-live="polite">Loading your account…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Patient */}
        <Route path="/patient" element={<PrivateRoute role="patient"><PatientDashboard /></PrivateRoute>} />
        <Route path="/patient/book" element={<PrivateRoute role="patient"><BookAppointment /></PrivateRoute>} />
        <Route path="/patient/appointments" element={<PrivateRoute role="patient"><MyAppointments /></PrivateRoute>} />
        <Route path="/patient/history" element={<PrivateRoute role="patient"><PatientHistory /></PrivateRoute>} />
        <Route path="/patient/profile" element={<PrivateRoute role="patient"><PatientProfile /></PrivateRoute>} />
        <Route path="/patient/bills" element={<PrivateRoute role="patient"><MyBills /></PrivateRoute>} />
        <Route path="/patient/exercises" element={<PrivateRoute role="patient"><PatientExercises /></PrivateRoute>} />

        {/* Admin */}
        <Route path="/admin" element={<PrivateRoute role="admin"><AdminDashboard /></PrivateRoute>} />
        <Route path="/admin/slots" element={<PrivateRoute role="admin"><ManageSlots /></PrivateRoute>} />
        <Route path="/admin/patients" element={<PrivateRoute role="admin"><Patients /></PrivateRoute>} />
        <Route path="/admin/patients/:id" element={<PrivateRoute role="admin"><PatientDetail /></PrivateRoute>} />
        <Route path="/admin/appointments" element={<PrivateRoute role="admin"><AllAppointments /></PrivateRoute>} />
        <Route path="/admin/landing" element={<PrivateRoute role="admin"><EditLandingPage /></PrivateRoute>} />
        <Route path="/admin/inventory" element={<PrivateRoute role="admin"><Inventory /></PrivateRoute>} />
        <Route path="/admin/billing" element={<PrivateRoute role="admin"><Billing /></PrivateRoute>} />
        <Route path="/admin/exercises" element={<PrivateRoute role="admin"><AdminExercises /></PrivateRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
