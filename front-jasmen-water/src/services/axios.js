import axios from "axios";

const DEFAULT_BASE_URL = "https://jasmen-full-production.up.railway.app/";

const rawBaseURL = import.meta.env.VITE_BASE_URL || DEFAULT_BASE_URL;

export const baseURL = rawBaseURL.endsWith("/") ? rawBaseURL : `${rawBaseURL}/`;

export default axios.create({
  baseURL,
});
