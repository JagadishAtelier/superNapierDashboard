import api from "./authApi";

const BASE_PATH = "/payment";

// ✅ Get all payments (authenticated admin)
export const getPayments = async () => {
  const res = await api.get(`${BASE_PATH}/list`);
  return res.data;
};

// ✅ Refund a payment (authenticated admin)
export const refundPayment = async (paymentId) => {
  const res = await api.post(`${BASE_PATH}/refund`, { payment_id: paymentId });
  return res.data;
};

// ✅ Get Razorpay settlements (optionally by date range, authenticated admin)
export const getSettlements = async (from, to) => {
  const res = await api.get(`${BASE_PATH}/settlements`, {
    params: { from, to },
  });
  return res.data;
};

// ✅ Reconcile unpaid orders against Razorpay captured/authorized payments
export const syncPayments = async () => {
  const res = await api.post(`${BASE_PATH}/sync`);
  return res.data;
};
