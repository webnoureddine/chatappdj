import axios from 'axios';
import { API_BASE_URL } from '../config';

// Single shared Axios instance. Every request goes through here so the
// backend URL (see src/config.js / .env) and the auth token only need
// to be set in one place.
const api = axios.create({
    baseURL: API_BASE_URL,
});

// Attach the JWT (if we have one) to every outgoing request.
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

export default api;
