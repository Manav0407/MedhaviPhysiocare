import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // send HttpOnly cookies automatically on every request
});

let csrfToken = null;
let csrfRequest = null;

const readCsrfCookie = () => {
  const match = document.cookie.match(/(?:^|; )csrfToken=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
};

const getCsrfToken = async () => {
  csrfToken = readCsrfCookie();
  if (csrfToken) return csrfToken;
  if (!csrfRequest) {
    csrfRequest = api.get('/auth/csrf')
      .then(({ data }) => {
        csrfToken = data.csrfToken;
        return csrfToken;
      })
      .finally(() => { csrfRequest = null; });
  }
  return csrfRequest;
};

api.interceptors.request.use(async (config) => {
  if (!['get', 'head', 'options'].includes((config.method || 'get').toLowerCase())) {
    config.headers['X-CSRF-Token'] = await getCsrfToken();
  }
  return config;
});

// ─── Axios interceptor: auto-refresh on 401 ──────────────────────────────────
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    // Only attempt refresh on 401, and not on auth routes themselves
    if (
      error.response?.status === 401 &&
      !original._retry &&
      !original.url.includes('/auth/login') &&
      !original.url.includes('/auth/register') &&
      !original.url.includes('/auth/refresh') &&
      !original.url.includes('/auth/google') &&
      !original.url.includes('/auth/phone/')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            original.headers['Authorization'] = `Bearer ${token}`;
            return api(original);
          })
          .catch((err) => Promise.reject(err));
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const { data } = await api.post('/auth/refresh');
        // Update default header for subsequent requests
        if (data.token) {
          api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
          original.headers['Authorization'] = `Bearer ${data.token}`;
        }
        processQueue(null, data.token);
        return api(original);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        // Clear any leftover auth header
        delete api.defaults.headers.common['Authorization'];
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const googleLogin = (credential) => api.post('/auth/google', { credential });
export const sendOtp = (email) => api.post('/auth/send-otp', { email });
export const register = (data) => api.post('/auth/register', data);
export const login = (data) => api.post('/auth/login', data);
export const logoutApi = () => api.post('/auth/logout');
export const refreshTokenApi = () => api.post('/auth/refresh');
export const forgotPassword = (email) => api.post('/auth/forgot-password', { email });
export const resetPassword = (data) => api.post('/auth/reset-password', data);
export const sendSecondaryAdminEmailOtp = (email) =>
  api.post('/auth/admin/secondary-email/send-otp', { email });
export const setSecondaryAdminEmail = (data) => api.put('/auth/admin/secondary-email', data);
export const getMe = () => api.get('/auth/me');
export const updateProfile = (data) => api.put('/auth/profile', data);
export const changePassword = (data) => api.put('/auth/change-password', data);

// ─── Slots ────────────────────────────────────────────────────────────────────
export const getSlotsByDate = (date) => api.get('/slots', { params: { date } });
export const getAllSlots = (params) => api.get('/slots/all', { params });
export const createSlots = (data) => api.post('/slots', data);
export const toggleBlockSlot = (id) => api.put(`/slots/${id}/block`);
export const deleteSlot = (id) => api.delete(`/slots/${id}`);

// ─── Appointments ─────────────────────────────────────────────────────────────
export const bookAppointment = (data) => api.post('/appointments', data);
export const getMyAppointments = () => api.get('/appointments/my');
export const getAllAppointments = (params) => api.get('/appointments', { params });
export const getAppointmentById = (id) => api.get(`/appointments/${id}`);
export const updateAppointmentStatus = (id, status) => api.put(`/appointments/${id}/status`, { status });
export const startAppointmentSession = (id, data = {}) => api.put(`/appointments/${id}/start`, data);
export const endAppointmentSession = (id, data = {}) => api.put(`/appointments/${id}/end`, data);
export const cancelAppointment = (id, data) => api.put(`/appointments/${id}/cancel`, data);

// ─── Patients (admin) ─────────────────────────────────────────────────────────
export const getAllPatients = () => api.get('/patients');
export const getPatientById = (id) => api.get(`/patients/${id}`);
export const updatePatient = (id, data) => api.put(`/patients/${id}`, data);

// ─── Therapist Profile ────────────────────────────────────────────────────────
export const getTherapistProfile = () => api.get('/therapist-profile');
export const updateTherapistProfile = (data) => api.put('/therapist-profile', data);
export const addEducationEntry = (data) => api.post('/therapist-profile/education', data);
export const removeEducationEntry = (idx) => api.delete(`/therapist-profile/education/${idx}`);
export const addServiceEntry = (data) => api.post('/therapist-profile/services', data);
export const removeServiceEntry = (idx) => api.delete(`/therapist-profile/services/${idx}`);
export const addTestimonialEntry = (data) => api.post('/therapist-profile/testimonials', data);
export const removeTestimonialEntry = (idx) => api.delete(`/therapist-profile/testimonials/${idx}`);
export const uploadGoogleReviewImages = (data) =>
  api.post('/therapist-profile/google-reviews/images', data);
export const removeGoogleReviewImage = (idx) =>
  api.delete(`/therapist-profile/google-reviews/images/${idx}`);

// ─── Inventory (admin) ────────────────────────────────────────────────────────
export const getAllInventory = () => api.get('/inventory');
export const getInventoryById = (id) => api.get(`/inventory/${id}`);
export const createInventoryItem = (data) => api.post('/inventory', data);
export const updateInventoryItem = (id, data) => api.put(`/inventory/${id}`, data);
export const deleteInventoryItem = (id) => api.delete(`/inventory/${id}`);
export const seedInventory = () => api.post('/inventory/seed');

// ─── Exercise Library ─────────────────────────────────────────────────────────
export const getAllExercises = () => api.get('/exercises');
export const getMyExercises = () => api.get('/exercises/my');
export const createExercise = (data) => api.post('/exercises', data);
export const updateExercise = (id, data) => api.put(`/exercises/${id}`, data);
export const setExerciseAccess = (exerciseId, patientId, hasAccess) =>
  api.put(`/exercises/${exerciseId}/access/${patientId}`, { hasAccess });
export const deleteExercise = (id) => api.delete(`/exercises/${id}`);

// ─── Notes (admin) ────────────────────────────────────────────────────────────
export const addNote = (data) => {
  if (data instanceof FormData) return api.post('/notes', data);
  return api.post('/notes', data);
};
export const getNotesByPatient = (patientId) => api.get(`/notes/patient/${patientId}`);
export const getNoteByAppointment = (appointmentId) => api.get(`/notes/appointment/${appointmentId}`);
export const updateNote = (id, data) => api.put(`/notes/${id}`, data);

// ─── Billing ──────────────────────────────────────────────────────────────────
export const createBill = (data) => api.post('/billing', data);
export const getAllBills = () => api.get('/billing');
export const getBillById = (id) => api.get(`/billing/${id}`);
export const getBillByAppointment = (appointmentId) => api.get(`/billing/appointment/${appointmentId}`);
export const getMyBills = () => api.get('/billing/my');
export const uploadBillImage = (data) => api.post('/billing', data);
export const replaceBillImage = (id, data) => api.put(`/billing/${id}/image`, data);
export const deleteBill = (id) => api.delete(`/billing/${id}`);

export default api;
