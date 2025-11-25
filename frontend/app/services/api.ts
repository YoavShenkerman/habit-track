import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "@/constants/url";

// Create an Axios instance with default configuration
const api = axios.create({
    baseURL: API_URL,
    timeout: 10000,
    headers: {
        "Content-Type": "application/json",
    },
});

// Add a request interceptor to include the access token in headers
api.interceptors.request.use(
    async (config) => {
        const token = await SecureStore.getItemAsync("access_token");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

export default api;