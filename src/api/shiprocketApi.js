import api from "./authApi";

const BASE_PATH = "/shiprocket";

export const assignAwb = (orderId) =>
  api.post(`${BASE_PATH}/assign-awb`, { orderId });

export const trackShipment = (orderId) =>
  api.get(`${BASE_PATH}/track/${orderId}`);

export const getLabel = (orderId) =>
  api.get(`${BASE_PATH}/label/${orderId}`, {
    responseType: "blob",
  });
