import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  X,
  CreditCard,
  Receipt,
  User,
  Phone,
  MapPin,
  Wallet,
  Banknote,
  QrCode,
  ClipboardCopy,
  Eye,
  CircleCheckBig,
  CircleX,
  Undo,
  Clock,
  Landmark,
  RefreshCw,
  Search,
  AlertTriangle,
  RotateCcw,
  ExternalLink,
  FileSpreadsheet,
  Copy,
  Loader2,
  ShieldAlert,
} from "lucide-react";

import {
  getPayments,
  refundPayment,
  getSettlements,
  syncPayments,
} from "../../api/payment";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const INITIAL_FILTERS = {
  searchQuery: "",
  status: "",
  method: "",
  fromDate: "",
  toDate: "",
};

function formatINR(amountInPaise) {
  const rupees = Number(amountInPaise || 0) / 100;
  return `₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(unixSeconds) {
  if (!unixSeconds) return { date: "N/A", time: "" };
  const d = new Date(unixSeconds * 1000);
  return {
    date: d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    time: d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function formatAddress(linkedOrder, notes) {
  if (linkedOrder?.shippingAddress) {
    const a = linkedOrder.shippingAddress;
    const parts = [a.addressLine1, a.addressLine2, a.city, a.state, a.pincode]
      .map((s) => (s || "").trim())
      .filter(Boolean);
    if (parts.length > 0) return parts.join(", ");
  }
  return notes?.address || "-";
}

function getNetCreditedPaise(txn) {
  if (txn.status !== "captured") return null;
  const net =
    (txn.amount || 0) -
    (txn.fee || 0) -
    (txn.tax || 0) -
    (txn.amount_refunded || 0);
  return Math.max(0, net);
}

function isRefundable(txn) {
  if (!txn) return false;
  return (
    txn.status === "captured" &&
    (txn.amount_refunded || 0) < (txn.amount || 0) &&
    txn.refund_status !== "full"
  );
}

function isUnsyncedWithOrder(txn) {
  if (!txn?.linkedOrder) return false;
  const gatewaySucceeded =
    txn.status === "captured" || txn.status === "authorized";
  return gatewaySucceeded && txn.linkedOrder.paymentStatus !== "paid";
}

function getStatusBadge(status) {
  const s = (status || "").toLowerCase();
  if (s === "captured") {
    return {
      label: "Captured",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (s === "authorized") {
    return {
      label: "Authorized",
      className: "bg-amber-50 text-amber-700 border-amber-200",
    };
  }
  if (s === "failed") {
    return {
      label: "Failed",
      className: "bg-red-50 text-red-700 border-red-200",
    };
  }
  if (s === "refunded") {
    return {
      label: "Refunded",
      className: "bg-purple-50 text-purple-700 border-purple-200",
    };
  }
  return {
    label: status || "Created",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  };
}

function formatMethodLabel(method) {
  const m = (method || "").toLowerCase();
  if (m === "upi") return "UPI";
  if (m === "card") return "Card";
  if (m === "netbanking") return "NetBanking";
  if (m === "wallet") return "Wallet";
  if (m === "emi") return "EMI";
  return method ? method.toUpperCase() : "-";
}

const PaymentDashboard = () => {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState([]);
  const [monthlyCredited, setMonthlyCredited] = useState(0);
  const [lastMonthCredited, setLastMonthCredited] = useState(0);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refunding, setRefunding] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const fetchPaymentsAndSettlements = async () => {
    try {
      setLoading(true);
      setFetchError(null);

      const now = new Date();
      // Current month (1st 00:00:00 through last day 23:59:59)
      const firstDayCurrent = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      const lastDayCurrent = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

      // Last month (handles January -> previous year December safely)
      const firstDayLast = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
      const lastDayLast = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

      const [payments, currentSettlements, lastSettlements] = await Promise.all([
        getPayments({ count: 100 }),
        getSettlements(
          Math.floor(firstDayCurrent.getTime() / 1000),
          Math.floor(lastDayCurrent.getTime() / 1000)
        ).catch(() => []),
        getSettlements(
          Math.floor(firstDayLast.getTime() / 1000),
          Math.floor(lastDayLast.getTime() / 1000)
        ).catch(() => []),
      ]);

      setTransactions(Array.isArray(payments) ? payments : []);

      const sumSettlements = (arr) =>
        (Array.isArray(arr) ? arr : []).reduce((acc, s) => acc + (s.amount || 0), 0);

      setMonthlyCredited(sumSettlements(currentSettlements));
      setLastMonthCredited(sumSettlements(lastSettlements));
    } catch (err) {
      console.error("Failed to fetch payments/settlements:", err);
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Failed to load payments from Razorpay";
      setFetchError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentsAndSettlements();
  }, []);

  // Close modals with Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (refundTarget && !refunding) {
          setRefundTarget(null);
        } else if (selectedTxn) {
          setSelectedTxn(null);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [refundTarget, refunding, selectedTxn]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters, itemsPerPage]);

  const safeCopy = (text, label = "Copied") => {
    if (!text) return;
    navigator.clipboard
      ?.writeText(String(text))
      .then(() => toast.success(`${label} copied`))
      .catch(() => toast.error("Could not copy to clipboard"));
  };

  const hasActiveFilters = Boolean(
    filters.searchQuery ||
      filters.status ||
      filters.method ||
      filters.fromDate ||
      filters.toDate
  );

  const filteredData = useMemo(() => {
    const query = filters.searchQuery.trim().toLowerCase();

    // Parse local inclusive day bounds so selecting a To Date includes the entire day
    let fromTs = null;
    if (filters.fromDate) {
      const [y, m, d] = filters.fromDate.split("-").map(Number);
      fromTs = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    }
    let toTs = null;
    if (filters.toDate) {
      const [y, m, d] = filters.toDate.split("-").map(Number);
      toTs = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
    }

    return transactions.filter((t) => {
      const txnMs = (t.created_at || 0) * 1000;
      if (fromTs !== null && txnMs < fromTs) return false;
      if (toTs !== null && txnMs > toTs) return false;

      if (filters.status && t.status?.toLowerCase() !== filters.status.toLowerCase()) {
        return false;
      }

      if (filters.method && t.method?.toLowerCase() !== filters.method.toLowerCase()) {
        return false;
      }

      if (query) {
        const haystack = [
          t.id,
          t.order_id,
          t.linkedOrder?.orderId,
          t.notes?.internalOrderId,
          t.linkedOrder?.buyerName,
          t.notes?.name,
          t.linkedOrder?.buyerEmail,
          t.email,
          t.linkedOrder?.buyerPhone,
          t.contact,
          t.notes?.contact,
          t.vpa,
          t.acquirer_data?.rrn,
          t.acquirer_data?.upi_transaction_id,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [transactions, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage, itemsPerPage]);

  // Month-over-month KPI metrics (safe across January rollover)
  const kpiStats = useMemo(() => {
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth();
    const prevDate = new Date(currYear, currMonth - 1, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth();

    const inMonth = (t, y, m) => {
      const d = new Date((t.created_at || 0) * 1000);
      return d.getFullYear() === y && d.getMonth() === m;
    };

    const currentTxns = transactions.filter((t) => inMonth(t, currYear, currMonth));
    const prevTxns = transactions.filter((t) => inMonth(t, prevYear, prevMonth));

    const capturedCurr = currentTxns.filter((t) => t.status === "captured");
    const capturedPrev = prevTxns.filter((t) => t.status === "captured");
    const capturedGrossPaise = capturedCurr.reduce((acc, t) => acc + (t.amount || 0), 0);

    const pendingOrAuthCount = transactions.filter(
      (t) => t.status === "authorized" || t.status === "created"
    ).length;
    const authorizedCount = transactions.filter((t) => t.status === "authorized").length;

    const failedCurr = currentTxns.filter((t) => t.status === "failed").length;
    const refundedAll = transactions.filter(
      (t) => t.status === "refunded" || (t.amount_refunded || 0) > 0
    );
    const refundedPaise = refundedAll.reduce(
      (acc, t) => acc + (t.amount_refunded || 0),
      0
    );

    const unsyncedCount = transactions.filter(isUnsyncedWithOrder).length;

    return {
      capturedCount: capturedCurr.length,
      capturedDelta: capturedCurr.length - capturedPrev.length,
      capturedGrossPaise,
      pendingOrAuthCount,
      authorizedCount,
      failedCurr,
      refundedCount: refundedAll.length,
      refundedPaise,
      unsyncedCount,
      settlementDiffPaise: monthlyCredited - lastMonthCredited,
    };
  }, [transactions, monthlyCredited, lastMonthCredited]);

  const handleConfirmRefund = async () => {
    if (!refundTarget || refunding) return;
    try {
      setRefunding(true);
      const res = await refundPayment(refundTarget.id, refundTarget.order_id);
      toast.success(
        res?.linkedOrderUpdated
          ? `Refund initiated for ${refundTarget.id} & order ${res.linkedOrderId} marked refunded`
          : `Refund initiated for ${refundTarget.id}`
      );
      setRefundTarget(null);
      if (selectedTxn?.id === refundTarget.id) {
        setSelectedTxn(null);
      }
      await fetchPaymentsAndSettlements();
    } catch (err) {
      console.error("Refund failed:", err);
      toast.error(err.response?.data?.error || err.response?.data?.message || "Refund failed");
    } finally {
      setRefunding(false);
    }
  };

  const handleSyncPayments = async () => {
    try {
      setSyncing(true);
      const res = await syncPayments();
      if (res.syncedCount > 0) {
        toast.success(`Synced ${res.syncedCount} paid order(s) with MongoDB`);
      } else {
        toast.success(`All ${res.checkedCount || 0} pending orders are already up to date`);
      }
      await fetchPaymentsAndSettlements();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to sync payments with Razorpay");
      console.error(err);
    } finally {
      setSyncing(false);
    }
  };

  const handleExportExcel = async () => {
    if (filteredData.length === 0) {
      toast.error("No transactions to export");
      return;
    }
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      const headers = [
        "Date & Time",
        "Payment ID",
        "Razorpay Order ID",
        "Internal Order ID",
        "Customer Name",
        "Email",
        "Phone",
        "Method",
        "Status",
        "Order DB Status",
        "Amount (INR)",
        "Fee + Tax (INR)",
        "Refunded (INR)",
        "Net Credited (INR)",
        "RRN / UTR",
      ].map((h) => ({ value: h, fontWeight: "bold", type: String }));

      const rows = filteredData.map((txn) => {
        const dt = formatDateTime(txn.created_at);
        const net = getNetCreditedPaise(txn);
        const feeTax = ((txn.fee || 0) + (txn.tax || 0)) / 100;
        return [
          { value: `${dt.date} ${dt.time}`.trim(), type: String },
          { value: String(txn.id || ""), type: String },
          { value: String(txn.order_id || "-"), type: String },
          {
            value: String(
              txn.linkedOrder?.orderId || txn.notes?.internalOrderId || "-"
            ),
            type: String,
          },
          {
            value: String(
              txn.linkedOrder?.buyerName || txn.notes?.name || "-"
            ),
            type: String,
          },
          {
            value: String(txn.linkedOrder?.buyerEmail || txn.email || "-"),
            type: String,
          },
          {
            value: String(
              txn.linkedOrder?.buyerPhone ||
                txn.notes?.contact ||
                txn.contact ||
                "-"
            ),
            type: String,
          },
          { value: formatMethodLabel(txn.method), type: String },
          { value: String(txn.status || "-"), type: String },
          {
            value: String(txn.linkedOrder?.paymentStatus || "-"),
            type: String,
          },
          { value: Number(((txn.amount || 0) / 100).toFixed(2)), type: Number },
          { value: Number(feeTax.toFixed(2)), type: Number },
          {
            value: Number(((txn.amount_refunded || 0) / 100).toFixed(2)),
            type: Number,
          },
          {
            value: net === null ? 0 : Number((net / 100).toFixed(2)),
            type: Number,
          },
          {
            value: String(
              txn.acquirer_data?.rrn ||
                txn.acquirer_data?.upi_transaction_id ||
                "-"
            ),
            type: String,
          },
        ];
      });

      const dateTag = new Date().toISOString().slice(0, 10);
      await writeXlsxFile([headers, ...rows], { sheet: "Payments" }).toFile(
        `razorpay-payments-${dateTag}.xlsx`
      );
      toast.success(`Exported ${filteredData.length} transaction(s)`);
    } catch (err) {
      console.error("Excel export failed:", err);
      toast.error("Failed to export Excel file");
    }
  };

  return (
    <div className="p-2 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-gray-900 uppercase tracking-tight">
            Payments & Settlements
          </h1>
          <p className="text-gray-500 text-sm font-medium mt-0.5">
            Live Razorpay transactions linked with SuperNapier orders
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchPaymentsAndSettlements}
            disabled={loading}
            className="flex items-center gap-1.5 border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 text-gray-700 text-sm font-semibold px-3.5 py-2 rounded-xl transition-colors"
            title="Refresh payments"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            onClick={handleExportExcel}
            disabled={loading || filteredData.length === 0}
            className="flex items-center gap-1.5 border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 text-gray-700 text-sm font-semibold px-3.5 py-2 rounded-xl transition-colors"
          >
            <FileSpreadsheet size={15} className="text-emerald-600" />
            Export Excel
          </button>
          <button
            onClick={handleSyncPayments}
            disabled={syncing}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-sm transition-colors"
            title="Reconcile captured/authorized Razorpay payments with pending orders"
          >
            <RefreshCw size={15} className={syncing ? "animate-spin" : ""} />
            {syncing ? "Syncing..." : "Sync Payments"}
          </button>
        </div>
      </div>

      {/* Unsynced Payments Reconciliation Banner */}
      {!loading && kpiStats.unsyncedCount > 0 && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-900">
                {kpiStats.unsyncedCount} successful bank payment
                {kpiStats.unsyncedCount > 1 ? "s are" : " is"} not yet marked as
                paid in Orders
              </p>
              <p className="text-xs text-amber-700 mt-0.5">
                Click Sync Payments to reconcile Razorpay records and update
                Dashboard Net Sales immediately.
              </p>
            </div>
          </div>
          <button
            onClick={handleSyncPayments}
            disabled={syncing}
            className="shrink-0 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors"
          >
            {syncing ? "Syncing..." : "Sync Now"}
          </button>
        </div>
      )}

      {/* Error Banner */}
      {fetchError && !loading && (
        <div className="flex items-center justify-between gap-3 bg-red-50 border border-red-200 rounded-2xl px-5 py-4 text-red-800">
          <div className="flex items-center gap-2.5 text-sm font-medium">
            <CircleX className="w-5 h-5 text-red-600 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            onClick={fetchPaymentsAndSettlements}
            className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading ? (
          [...Array(4)].map((_, i) => (
            <div
              key={i}
              className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm animate-pulse space-y-3"
            >
              <div className="h-3.5 bg-gray-200 rounded w-1/2" />
              <div className="h-7 bg-gray-200 rounded w-2/3" />
              <div className="h-3 bg-gray-100 rounded w-1/3" />
            </div>
          ))
        ) : (
          <>
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Settled This Month
                </p>
                <p className="text-2xl font-black text-gray-900 mt-1.5">
                  {formatINR(monthlyCredited)}
                </p>
                <p
                  className={`text-xs font-semibold mt-1.5 ${
                    kpiStats.settlementDiffPaise >= 0
                      ? "text-emerald-600"
                      : "text-red-500"
                  }`}
                >
                  {kpiStats.settlementDiffPaise >= 0 ? "↑" : "↓"}{" "}
                  {formatINR(Math.abs(kpiStats.settlementDiffPaise))} vs last
                  month
                </p>
              </div>
              <div className="p-3 rounded-xl bg-cyan-50 text-cyan-700">
                <Landmark className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Captured (This Month)
                </p>
                <p className="text-2xl font-black text-gray-900 mt-1.5">
                  {kpiStats.capturedCount}
                </p>
                <p className="text-xs font-medium text-gray-500 mt-1.5">
                  Gross {formatINR(kpiStats.capturedGrossPaise)} ·{" "}
                  <span
                    className={
                      kpiStats.capturedDelta >= 0
                        ? "text-emerald-600 font-semibold"
                        : "text-red-500 font-semibold"
                    }
                  >
                    {kpiStats.capturedDelta >= 0 ? "+" : ""}
                    {kpiStats.capturedDelta} vs last mo
                  </span>
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700">
                <CircleCheckBig className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Authorized / Pending
                </p>
                <p className="text-2xl font-black text-gray-900 mt-1.5">
                  {kpiStats.pendingOrAuthCount}
                </p>
                <p className="text-xs font-medium text-amber-600 mt-1.5">
                  {kpiStats.authorizedCount > 0
                    ? `${kpiStats.authorizedCount} awaiting capture`
                    : "No uncaptured payments"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
                <Clock className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Failed / Refunded
                </p>
                <p className="text-2xl font-black text-gray-900 mt-1.5">
                  {kpiStats.failedCurr}{" "}
                  <span className="text-base font-semibold text-gray-400">
                    / {kpiStats.refundedCount}
                  </span>
                </p>
                <p className="text-xs font-medium text-gray-500 mt-1.5">
                  Refunded total: {formatINR(kpiStats.refundedPaise)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-red-50 text-red-600">
                <CircleX className="w-5 h-5" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-wrap items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[230px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
            }
            placeholder="Search Payment ID, Order ID (ORD...), Customer, Email, Phone, UTR..."
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-gray-300 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        {/* From Date */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-gray-400">From</span>
          <input
            type="date"
            value={filters.fromDate}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, fromDate: e.target.value }))
            }
            className="h-10 rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        {/* To Date */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-gray-400">To</span>
          <input
            type="date"
            value={filters.toDate}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, toDate: e.target.value }))
            }
            className="h-10 rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        {/* Status Filter */}
        <div className="w-[155px]">
          <Select
            value={filters.status || "all"}
            onValueChange={(val) =>
              setFilters((prev) => ({
                ...prev,
                status: val === "all" ? "" : val,
              }))
            }
          >
            <SelectTrigger className="h-10 w-full rounded-lg text-sm">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="captured">Captured (Success)</SelectItem>
                <SelectItem value="authorized">Authorized</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="refunded">Refunded</SelectItem>
                <SelectItem value="created">Created (Pending)</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {/* Method Filter */}
        <div className="w-[145px]">
          <Select
            value={filters.method || "all"}
            onValueChange={(val) =>
              setFilters((prev) => ({
                ...prev,
                method: val === "all" ? "" : val,
              }))
            }
          >
            <SelectTrigger className="h-10 w-full rounded-lg text-sm">
              <SelectValue placeholder="All Methods" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">All Methods</SelectItem>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="netbanking">NetBanking</SelectItem>
                <SelectItem value="wallet">Wallet</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {hasActiveFilters && (
          <button
            onClick={() => setFilters(INITIAL_FILTERS)}
            className="h-10 px-3 rounded-lg text-xs font-bold text-gray-600 hover:text-gray-900 hover:bg-gray-100 border border-gray-200 flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={13} />
            Clear
          </button>
        )}
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 animate-pulse space-y-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-11 bg-gray-100 rounded-xl w-full" />
              ))}
            </div>
          ) : paginatedData.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400">
                <CreditCard className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-gray-800">
                No transactions found
              </h3>
              <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
                {hasActiveFilters
                  ? "No Razorpay transactions match your active filters. Try widening the date range or clearing filters."
                  : "Recent Razorpay payments will appear here as customers complete checkout."}
              </p>
              {hasActiveFilters && (
                <button
                  onClick={() => setFilters(INITIAL_FILTERS)}
                  className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100 text-left text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3.5">Date & Time</th>
                  <th className="px-4 py-3.5">Order / Payment ID</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Amount</th>
                  <th className="px-4 py-3.5 text-right">Net Credited</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedData.map((txn) => {
                  const dt = formatDateTime(txn.created_at);
                  const badge = getStatusBadge(txn.status);
                  const netPaise = getNetCreditedPaise(txn);
                  const unsynced = isUnsyncedWithOrder(txn);
                  const refundable = isRefundable(txn);
                  const customerName =
                    txn.linkedOrder?.buyerName || txn.notes?.name || "";
                  const customerSub =
                    txn.linkedOrder?.buyerEmail ||
                    txn.email ||
                    txn.linkedOrder?.buyerPhone ||
                    txn.contact ||
                    "-";
                  const internalOrderCode =
                    txn.linkedOrder?.orderId || txn.notes?.internalOrderId;

                  return (
                    <tr
                      key={txn.id}
                      className="hover:bg-gray-50/80 transition-colors"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-semibold text-gray-800">
                          {dt.date}
                        </div>
                        <div className="text-xs text-gray-400">{dt.time}</div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-gray-800">
                            {txn.id}
                          </span>
                          <button
                            onClick={() => safeCopy(txn.id, "Payment ID")}
                            className="text-gray-400 hover:text-gray-700 p-0.5 rounded"
                            title="Copy Payment ID"
                          >
                            <Copy size={12} />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          {internalOrderCode && txn.linkedOrder?._id ? (
                            <button
                              onClick={() =>
                                navigate(`/orders/${txn.linkedOrder._id}`)
                              }
                              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 hover:underline"
                            >
                              {internalOrderCode}
                              <ExternalLink size={11} />
                            </button>
                          ) : internalOrderCode ? (
                            <span className="text-xs font-semibold text-gray-600">
                              {internalOrderCode}
                            </span>
                          ) : (
                            <span className="font-mono text-[11px] text-gray-400">
                              {txn.order_id || "-"}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 max-w-[200px]">
                        <div className="font-semibold text-gray-800 truncate">
                          {customerName || "Guest / Razorpay"}
                        </div>
                        <div className="text-xs text-gray-500 truncate">
                          {customerSub}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                          {formatMethodLabel(txn.method)}
                        </span>
                        {txn.bank && (
                          <div className="text-[11px] text-gray-400 mt-0.5">
                            {txn.bank}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          {unsynced && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800"
                              title={`Order ${txn.linkedOrder.orderId} is still '${txn.linkedOrder.paymentStatus}' in DB`}
                            >
                              <AlertTriangle size={10} />
                              Unsynced in Orders
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-bold text-gray-900">
                        {formatINR(txn.amount)}
                        {(txn.amount_refunded || 0) > 0 && (
                          <div className="text-[11px] font-medium text-purple-600">
                            -{formatINR(txn.amount_refunded)} ref.
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {netPaise === null ? (
                          <span className="text-gray-400 font-medium">—</span>
                        ) : (
                          <span className="font-semibold text-emerald-700">
                            {formatINR(netPaise)}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => setSelectedTxn(txn)}
                            className="inline-flex items-center gap-1 px-2.5 py-2.5 rounded-lg text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
                            title="View payment details"
                          >
                            <Eye size={14} />
                          </button>
                          {refundable && (
                            <button
                              onClick={() => setRefundTarget(txn)}
                              title="Refund"
                              className="inline-flex items-center gap-1 px-2.5 py-2.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
                            >
                              <Undo size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        {!loading && filteredData.length > 0 && (
          <div className="px-4 py-3.5 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-3 text-sm bg-gray-50/50">
            <p className="text-gray-500 text-xs sm:text-sm">
              Showing{" "}
              <span className="font-semibold text-gray-800">
                {(currentPage - 1) * itemsPerPage + 1}
              </span>
              –
              <span className="font-semibold text-gray-800">
                {Math.min(currentPage * itemsPerPage, filteredData.length)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-gray-800">
                {filteredData.length}
              </span>{" "}
              transactions
              {transactions.length !== filteredData.length &&
                ` (filtered from ${transactions.length})`}
            </p>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span>Rows:</span>
                <Select
                  value={String(itemsPerPage)}
                  onValueChange={(val) => setItemsPerPage(Number(val))}
                >
                  <SelectTrigger className="h-8 w-[72px] rounded-md px-2 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  className="px-3 py-1.5 border border-gray-200 bg-white rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Prev
                </button>
                <span className="px-2 text-xs text-gray-600">
                  Page <strong>{currentPage}</strong> / {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(p + 1, totalPages))
                  }
                  className="px-3 py-1.5 border border-gray-200 bg-white rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Payment Details Modal */}
      {selectedTxn && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedTxn(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
                  <CreditCard size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">
                    Payment Details
                  </h3>
                  <p className="text-xs text-gray-500">
                    {formatDateTime(selectedTxn.created_at).date} at{" "}
                    {formatDateTime(selectedTxn.created_at).time}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTxn(null)}
                className="p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm text-gray-700">
              {/* Status & Quick Order Link */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      getStatusBadge(selectedTxn.status).className
                    }`}
                  >
                    {getStatusBadge(selectedTxn.status).label}
                  </span>
                  {selectedTxn.linkedOrder && (
                    <span className="text-xs text-gray-500">
                      Order DB:{" "}
                      <strong className="capitalize text-gray-800">
                        {selectedTxn.linkedOrder.paymentStatus?.replace("_", " ")}
                      </strong>
                    </span>
                  )}
                </div>
                {selectedTxn.linkedOrder?._id && (
                  <button
                    onClick={() => {
                      const targetId = selectedTxn.linkedOrder._id;
                      setSelectedTxn(null);
                      navigate(`/orders/${targetId}`);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    Open Order {selectedTxn.linkedOrder.orderId}
                    <ExternalLink size={13} />
                  </button>
                )}
              </div>

              {/* Identifiers */}
              <div className="space-y-2.5">
                <DetailRow
                  icon={<CreditCard size={16} />}
                  label="Payment ID"
                  value={selectedTxn.id}
                  mono
                  onCopy={() => safeCopy(selectedTxn.id, "Payment ID")}
                />
                <DetailRow
                  icon={<Receipt size={16} />}
                  label="Razorpay Order ID"
                  value={selectedTxn.order_id || "-"}
                  mono
                  onCopy={
                    selectedTxn.order_id
                      ? () => safeCopy(selectedTxn.order_id, "Razorpay Order ID")
                      : null
                  }
                />
                <DetailRow
                  icon={<Receipt size={16} />}
                  label="Internal Order ID"
                  value={
                    selectedTxn.linkedOrder?.orderId ||
                    selectedTxn.notes?.internalOrderId ||
                    "-"
                  }
                  mono
                />
              </div>

              <hr className="border-gray-100" />

              {/* Customer Details */}
              <div className="space-y-2.5">
                <DetailRow
                  icon={<User size={16} />}
                  label="Customer"
                  value={`${
                    selectedTxn.linkedOrder?.buyerName ||
                    selectedTxn.notes?.name ||
                    "Not provided"
                  } (${
                    selectedTxn.linkedOrder?.buyerEmail ||
                    selectedTxn.email ||
                    "-"
                  })`}
                />
                <DetailRow
                  icon={<Phone size={16} />}
                  label="Contact"
                  value={
                    selectedTxn.linkedOrder?.buyerPhone ||
                    selectedTxn.notes?.contact ||
                    selectedTxn.contact ||
                    "-"
                  }
                />
                <DetailRow
                  icon={<MapPin size={16} />}
                  label="Shipping Address"
                  value={formatAddress(
                    selectedTxn.linkedOrder,
                    selectedTxn.notes
                  )}
                />
              </div>

              <hr className="border-gray-100" />

              {/* Amount Breakdown */}
              <div className="space-y-2 bg-gray-50/70 p-4 rounded-xl border border-gray-100">
                <div className="flex justify-between">
                  <span className="text-gray-500">Gross Amount</span>
                  <span className="font-bold text-gray-900">
                    {formatINR(selectedTxn.amount)}
                  </span>
                </div>
                {(selectedTxn.fee || 0) > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Razorpay Fee</span>
                    <span>-{formatINR(selectedTxn.fee)}</span>
                  </div>
                )}
                {(selectedTxn.tax || 0) > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>GST on Fee</span>
                    <span>-{formatINR(selectedTxn.tax)}</span>
                  </div>
                )}
                {(selectedTxn.amount_refunded || 0) > 0 && (
                  <div className="flex justify-between text-purple-700 font-medium">
                    <span>Amount Refunded</span>
                    <span>-{formatINR(selectedTxn.amount_refunded)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2.5 mt-2 border-t border-gray-200 font-bold text-emerald-700">
                  <span className="flex items-center gap-2">
                    <Wallet size={16} />
                    Approx. Net Credited
                  </span>
                  <span>
                    {getNetCreditedPaise(selectedTxn) === null
                      ? "₹0.00 (Not captured)"
                      : formatINR(getNetCreditedPaise(selectedTxn))}
                  </span>
                </div>
              </div>

              {/* Payment Method & Acquirer Data */}
              <div className="space-y-2.5">
                <DetailRow
                  icon={<Banknote size={16} />}
                  label="Payment Method"
                  value={[
                    formatMethodLabel(selectedTxn.method),
                    selectedTxn.bank,
                    selectedTxn.wallet,
                    selectedTxn.vpa,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
                {selectedTxn.acquirer_data?.upi_transaction_id && (
                  <DetailRow
                    icon={<QrCode size={16} />}
                    label="UPI Transaction ID"
                    value={selectedTxn.acquirer_data.upi_transaction_id}
                    mono
                    onCopy={() =>
                      safeCopy(
                        selectedTxn.acquirer_data.upi_transaction_id,
                        "UPI Transaction ID"
                      )
                    }
                  />
                )}
                {selectedTxn.acquirer_data?.rrn && (
                  <DetailRow
                    icon={<ClipboardCopy size={16} />}
                    label="Bank RRN"
                    value={selectedTxn.acquirer_data.rrn}
                    mono
                    onCopy={() =>
                      safeCopy(selectedTxn.acquirer_data.rrn, "RRN")
                    }
                  />
                )}
                {selectedTxn.error_description && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-700">
                    <strong>Failure Reason:</strong>{" "}
                    {selectedTxn.error_description}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-2">
              {isRefundable(selectedTxn) && (
                <button
                  onClick={() => setRefundTarget(selectedTxn)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors"
                >
                  Initiate Refund
                </button>
              )}
              <button
                onClick={() => setSelectedTxn(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safe Refund Confirmation Modal */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !refunding && setRefundTarget(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border border-gray-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Confirm Live Refund
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  This will initiate an irreversible full refund through
                  Razorpay and update the linked order status to{" "}
                  <strong className="text-gray-800">Refunded</strong>.
                </p>
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Payment ID</span>
                <span className="font-mono text-xs font-bold text-gray-800">
                  {refundTarget.id}
                </span>
              </div>
              {(refundTarget.linkedOrder?.orderId ||
                refundTarget.notes?.internalOrderId) && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Order ID</span>
                  <span className="font-bold text-gray-800">
                    {refundTarget.linkedOrder?.orderId ||
                      refundTarget.notes?.internalOrderId}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-500">Customer</span>
                <span className="font-semibold text-gray-800">
                  {refundTarget.linkedOrder?.buyerName ||
                    refundTarget.email ||
                    refundTarget.contact ||
                    "-"}
                </span>
              </div>
              <div className="flex justify-between pt-2 mt-1 border-t border-gray-200">
                <span className="font-bold text-gray-700">Refund Amount</span>
                <span className="font-black text-red-600 text-base">
                  {formatINR(
                    (refundTarget.amount || 0) -
                      (refundTarget.amount_refunded || 0)
                  )}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setRefundTarget(null)}
                disabled={refunding}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRefund}
                disabled={refunding}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 flex items-center gap-2 transition-colors"
              >
                {refunding ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Processing...
                  </>
                ) : (
                  "Confirm Refund"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentDashboard;

const DetailRow = ({ icon, label, value, mono = false, onCopy = null }) => (
  <div className="flex items-start gap-3">
    {icon && (
      <span className="mt-0.5 text-gray-400 shrink-0">{icon}</span>
    )}
    <span className="min-w-[140px] text-gray-500 font-medium shrink-0">
      {label}
    </span>
    <div className="flex-1 flex items-center justify-end gap-1.5 text-right min-w-0">
      <span
        className={`text-gray-900 break-all ${
          mono ? "font-mono text-xs font-semibold" : "font-medium"
        }`}
      >
        {value}
      </span>
      {onCopy && (
        <button
          onClick={onCopy}
          className="text-gray-400 hover:text-gray-700 p-1 rounded shrink-0"
          title={`Copy ${label}`}
        >
          <Copy size={13} />
        </button>
      )}
    </div>
  </div>
);
