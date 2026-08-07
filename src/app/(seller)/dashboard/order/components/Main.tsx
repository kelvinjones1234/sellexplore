// "use client";

// import React, { useCallback, useEffect, useMemo, useState } from "react";
// import {
//   ShoppingBag,
//   Users,
//   CheckCircle,
//   Search,
//   ChevronDown,
//   Banknote,
//   ArrowRight,
//   Loader2,
// } from "lucide-react";
// import Link from "next/link";
// import {
//   getOrderStatsAction,
//   getOrdersAction,
// } from "@/src/actions/order.actions";
// import { OrderListItem } from "../types";

// const STATUS_META: Record<string, { label: string; dot: string; badge: string }> = {
//   pending: {
//     label: "Pending",
//     dot: "bg-yellow-500",
//     badge: "bg-yellow-50 text-yellow-700 border-yellow-200",
//   },
//   processing: {
//     label: "Processing",
//     dot: "bg-blue-500",
//     badge: "bg-blue-50 text-blue-700 border-blue-200",
//   },
//   fulfilled: {
//     label: "Fulfilled",
//     dot: "bg-emerald-500",
//     badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
//   },
//   cancelled: {
//     label: "Cancelled",
//     dot: "bg-red-500",
//     badge: "bg-red-50 text-red-700 border-red-200",
//   },
//   abandoned: {
//     label: "Abandoned",
//     dot: "bg-gray-400",
//     badge: "bg-gray-50 text-gray-600 border-gray-200",
//   },
// };

// const ORDER_STATUSES = [
//   "pending",
//   "processing",
//   "fulfilled",
//   "cancelled",
//   "abandoned",
// ];

// function formatCurrency(value: string | number) {
//   const numeric = typeof value === "string" ? parseFloat(value) : value;
//   if (isNaN(numeric)) return "NGN 0.00";
//   return `NGN ${numeric.toLocaleString(undefined, {
//     minimumFractionDigits: 2,
//     maximumFractionDigits: 2,
//   })}`;
// }

// function buildMonthlyData(orders: OrderListItem[], labels: string[]) {
//   const counts = labels.map(() => 0);
//   const map = new Map<string, number>();

//   for (const order of orders) {
//     const d = new Date(order.createdAt);
//     const key = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
//     map.set(key, (map.get(key) || 0) + 1);
//   }

//   // Align with the rolling 12 months
//   labels.forEach((label, i) => {
//     counts[i] = map.get(label) || 0;
//   });

//   return counts;
// }

// const Main: React.FC = () => {
//   const [activeTab, setActiveTab] = useState("pending");
//   const [searchTerm, setSearchTerm] = useState("");
//   const [page, setPage] = useState(1);
//   const pageSize = 10;
//   const [statsOpen, setStatsOpen] = useState(true);
//   const [chartOpen, setChartOpen] = useState(true);
//   const [ordersOpen, setOrdersOpen] = useState(true);

//   const [stats, setStats] = useState({
//     totalOrders: 0,
//     totalVolume: 0,
//     customers: 0,
//     fulfilled: 0,
//     statusCounts: {} as Record<string, number>,
//   });
//   const [orders, setOrders] = useState<OrderListItem[]>([]);
//   const [total, setTotal] = useState(0);
//   const [loading, setLoading] = useState(true);
//   const [listLoading, setListLoading] = useState(false);
//   const [error, setError] = useState<string | null>(null);

//   const monthLabels = useMemo(() => formatTwelveMonths(), []);
//   const [allForChart, setAllForChart] = useState<OrderListItem[]>([]);

//   const fetchStats = useCallback(async () => {
//     try {
//       const data = await getOrderStatsAction();
//       setStats(data);
//     } catch (err: any) {
//       console.error("stats error", err);
//     }
//   }, []);

//   // Chart data: fetch latest 200 orders regardless of status for the line chart
//   const fetchChartData = useCallback(async () => {
//     try {
//       const data = await getOrdersAction({ page: 1, pageSize: 200 });
//       setAllForChart(data.results);
//     } catch (err) {
//       // Non-blocking for the chart
//     }
//   }, []);

//   const fetchOrders = useCallback(async () => {
//     setListLoading(true);
//     setError(null);
//     try {
//       const data = await getOrdersAction({
//         page,
//         pageSize,
//         search: searchTerm,
//         status: activeTab,
//       });
//       setOrders(data.results);
//       setTotal(data.count);
//     } catch (err: any) {
//       setError(err.message || "Failed to load orders.");
//     } finally {
//       setListLoading(false);
//     }
//   }, [page, searchTerm, activeTab]);

//   useEffect(() => {
//     fetchStats();
//     fetchChartData();
//   }, [fetchStats, fetchChartData]);

//   useEffect(() => {
//     fetchOrders();
//   }, [fetchOrders]);

//   useEffect(() => {
//     setPage(1);
//   }, [activeTab, searchTerm]);

//   const totalPages = Math.max(1, Math.ceil(total / pageSize));
//   const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
//   const endItem = Math.min(page * pageSize, total);
//   const monthlyCounts = useMemo(
//     () => buildMonthlyData(allForChart, monthLabels),
//     [allForChart, monthLabels],
//   );
//   const maxMonthly = Math.max(1, ...monthlyCounts);

//   const statCards = [
//     {
//       icon: ShoppingBag,
//       label: "Total Orders",
//       value: stats.totalOrders.toLocaleString(),
//       color: "bg-red-500",
//     },
//     {
//       icon: Banknote,
//       label: "Total Volume",
//       value: formatCurrency(stats.totalVolume),
//       color: "bg-orange-500",
//     },
//     { icon: Users, label: "Customers", value: stats.customers.toLocaleString(), color: "bg-orange-500" },
//     { icon: CheckCircle, label: "Fulfilled", value: stats.fulfilled.toLocaleString(), color: "bg-green-500" },
//   ];

//   return (
//     <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)]">
//       {/* Header */}
//       <header className="sticky top-0 bg-[var(--color-bg-primary)] border-b border-[var(--color-border-default)] px-4 py-3 z-10">
//         <div className="flex items-center justify-between">
//           <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
//             <span>Orders</span>
//           </div>
//           <div className="flex items-center gap-2">
//             <span className="text-[var(--color-brand-primary)]">⚡</span>
//             <span className="text-sm font-medium text-[var(--color-text-secondary)]">
//               Quick Actions
//             </span>
//             <ChevronDown className="w-4 h-4 text-[var(--color-text-secondary)]" />
//           </div>
//         </div>
//       </header>

//       <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-28">
//         {/* Page Header (matches ProductDetailEditor) */}
//         <div className="flex justify-between items-start mb-6">
//           <div>
//             <h2 className="font-semibold text-lg text-[var(--color-text-primary)]">
//               Orders
//             </h2>
//             <p className="text-sm text-[var(--color-text-muted)] mt-1">
//               Manage orders placed by your buyers
//             </p>
//           </div>
//         </div>

//         {/* Stats Section */}
//         <div className="border border-[var(--color-border-strong)] rounded-2xl overflow-hidden mb-5">
//           <button
//             onClick={() => setStatsOpen((o) => !o)}
//             className="w-full px-4 py-3.5 text-left text-sm text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer hover:bg-[var(--color-bg-secondary)] transition-colors"
//           >
//             <span className="flex items-center gap-3">
//               <ShoppingBag className="w-4 h-4 text-[var(--color-text-secondary)]" />
//               Overview
//             </span>
//             <ChevronDown
//               className={`w-5 h-5 transition-transform duration-200 ${statsOpen ? "rotate-180" : ""}`}
//             />
//           </button>
//           {statsOpen && (
//             <div className="border-t border-[var(--color-border-strong)]">
//               <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-[var(--color-border-default)]">
//                 {statCards.map((stat, index) => {
//                   const Icon = stat.icon;
//                   return (
//                     <div
//                       key={index}
//                       className="text-center p-4 bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] transition-colors"
//                     >
//                       <div
//                         className={`inline-flex items-center p-3 rounded-full ${stat.color} mb-2 mx-auto`}
//                       >
//                         <Icon className="w-5 h-5 text-white" />
//                       </div>
//                       <div className="text-xs md:text-sm font-medium text-[var(--color-text-secondary)]">
//                         {stat.label}
//                       </div>
//                       <div className="text-lg md:text-2xl font-bold text-[var(--color-text-primary)] tabular-nums">
//                         {stat.value}
//                       </div>
//                     </div>
//                   );
//                 })}
//               </div>
//             </div>
//           )}
//         </div>

//         {/* Chart Section */}
//         <div className="border border-[var(--color-border-strong)] rounded-2xl overflow-hidden mb-5">
//           <button
//             onClick={() => setChartOpen((o) => !o)}
//             className="w-full px-4 py-3.5 text-left text-sm text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer hover:bg-[var(--color-bg-secondary)] transition-colors"
//           >
//             <span className="flex items-center gap-3">
//               <Banknote className="w-4 h-4 text-[var(--color-text-secondary)]" />
//               Orders This Year
//             </span>
//             <span className="text-xs font-normal text-[var(--color-text-muted)]">
//               Last 12 months
//             </span>
//             <ChevronDown
//               className={`w-5 h-5 transition-transform duration-200 ${chartOpen ? "rotate-180" : ""}`}
//             />
//           </button>
//           {chartOpen && (
//             <div className="px-4 pb-5 pt-3 border-t border-[var(--color-border-strong)]">
//               <div className="h-56 md:h-64 flex items-end gap-2 md:gap-3">
//                 {monthLabels.map((label, i) => {
//                   const count = monthlyCounts[i];
//                   const height = Math.round((count / maxMonthly) * 100);
//                   return (
//                     <div
//                       key={label}
//                       className="flex-1 flex flex-col items-center gap-2 h-full justify-end group"
//                       title={`${label}: ${count} order${count !== 1 ? "s" : ""}`}
//                     >
//                       <span className="text-[10px] tabular-nums text-[var(--color-text-secondary)] opacity-0 group-hover:opacity-100 transition-opacity">
//                         {count}
//                       </span>
//                       <div
//                         className={`w-full max-w-[28px] rounded-t-md transition-all ${
//                           count > 0
//                             ? "bg-[var(--color-brand-primary)] group-hover:bg-[var(--color-brand-hover)]"
//                             : "bg-[var(--color-bg-secondary)]"
//                         }`}
//                         style={{ height: `${Math.max(height, 2)}%` }}
//                       />
//                       <span className="text-[9px] md:text-[10px] text-[var(--color-text-muted)] whitespace-nowrap">
//                         {label}
//                       </span>
//                     </div>
//                   );
//                 })}
//               </div>
//             </div>
//           )}
//         </div>

//         {/* Orders Table Section */}
//         <div className="border border-[var(--color-border-strong)] rounded-2xl overflow-hidden">
//           <button
//             onClick={() => setOrdersOpen((o) => !o)}
//             className="w-full px-4 py-3.5 text-left text-sm text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer hover:bg-[var(--color-bg-secondary)] transition-colors"
//           >
//             <span className="flex items-center gap-3">
//               <CheckCircle className="w-4 h-4 text-[var(--color-text-secondary)]" />
//               Manage Orders
//             </span>
//             <span className="text-xs font-normal text-[var(--color-text-muted)] tabular-nums">
//               {total} total
//             </span>
//             <ChevronDown
//               className={`w-5 h-5 transition-transform duration-200 ${ordersOpen ? "rotate-180" : ""}`}
//             />
//           </button>
//           {ordersOpen && (
//             <div className="border-t border-[var(--color-border-strong)]">
//               {/* Tabs + Search */}
//               <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 px-4 py-4">
//                 <div className="flex items-center gap-2 overflow-x-auto no-scrollbar w-full sm:w-auto pb-1 sm:pb-0">
//                   {ORDER_STATUSES.map((status) => (
//                     <button
//                       key={status}
//                       onClick={() => setActiveTab(status)}
//                       className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
//                         activeTab === status
//                           ? "bg-[var(--color-brand-primary)] text-white shadow-sm"
//                           : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border-default)]"
//                       }`}
//                     >
//                       {STATUS_META[status].label}
//                       <span className="ml-2 tabular-nums">
//                         {stats.statusCounts[status] || 0}
//                       </span>
//                     </button>
//                   ))}
//                 </div>

//                 <div className="relative flex-1 sm:w-56 w-full">
//                   <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[var(--color-text-secondary)]" />
//                   <input
//                     type="text"
//                     placeholder="Search orders"
//                     value={searchTerm}
//                     onChange={(e) => setSearchTerm(e.target.value)}
//                     className="w-full pl-10 pr-4 py-2.5 border border-[var(--color-border-strong)] rounded-xl text-sm bg-[var(--color-bg-surface)]"
//                   />
//                 </div>
//               </div>

//               {listLoading ? (
//                 <div className="flex items-center justify-center py-16">
//                   <Loader2 className="w-6 h-6 animate-spin text-[var(--color-brand-primary)]" />
//                 </div>
//               ) : error ? (
//                 <div className="text-center py-12">
//                   <p className="text-[var(--color-text-secondary)]">{error}</p>
//                 </div>
//               ) : orders.length === 0 ? (
//                 <div className="text-center py-12">
//                   <ShoppingBag className="w-12 h-12 text-[var(--color-text-muted)] mx-auto mb-4" />
//                   <h3 className="text-lg font-medium text-[var(--color-text-primary)] mb-2">
//                     No Orders
//                   </h3>
//                   <p className="text-[var(--color-text-secondary)]">
//                     You have no{" "}
//                     {STATUS_META[activeTab].label.toLowerCase()} orders yet.
//                   </p>
//                 </div>
//               ) : (
//                 <>
//                   {/* Orders Table */}
//                   <div className="overflow-x-auto px-4 pb-4">
//                     <table className="w-full min-w-[640px]">
//                       <thead>
//                         <tr className="border-b border-[var(--color-border-default)]">
//                           <th className="px-3 py-3 text-left text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wider">
//                             Order
//                           </th>
//                           <th className="px-3 py-3 text-left text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wider">
//                             Customer
//                           </th>
//                           <th className="px-3 py-3 text-left text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wider">
//                             Items
//                           </th>
//                           <th className="px-3 py-3 text-left text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wider">
//                             Status
//                           </th>
//                           <th className="px-3 py-3 text-right text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wider">
//                             Total
//                           </th>
//                           <th className="px-3 py-3 text-left text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wider">
//                             Date
//                           </th>
//                           <th className="px-3 py-3" />
//                         </tr>
//                       </thead>
//                       <tbody className="divide-y divide-[var(--color-border-default)]">
//                         {orders.map((order) => (
//                           <tr key={order.id} className="hover:bg-[var(--color-bg-surface)]">
//                             <td className="px-3 py-4 whitespace-nowrap">
//                               <Link
//                                 href={`/dashboard/order/${order.id}`}
//                                 className="text-[13px] md:text-sm font-medium text-[var(--color-text-primary)] hover:text-[var(--color-brand-primary)] transition-colors tabular-nums"
//                               >
//                                 #{order.reference || order.id.slice(0, 8)}
//                               </Link>
//                             </td>
//                             <td className="px-3 py-4 whitespace-nowrap">
//                               <div className="text-[13px] md:text-sm text-[var(--color-text-primary)]">
//                                 {order.customer?.name || "Unknown"}
//                               </div>
//                               <div className="text-xs text-[var(--color-text-muted)]">
//                                 {order.customer?.phone || "—"}
//                               </div>
//                             </td>
//                             <td className="px-3 py-4 whitespace-nowrap text-[13px] md:text-sm tabular-nums">
//                               {order.itemsCount}
//                             </td>
//                             <td className="px-3 py-4 whitespace-nowrap">
//                               <span
//                                 className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] md:text-[11px] font-medium border ${
//                                   STATUS_META[order.status]?.badge
//                                 }`}
//                               >
//                                 <span
//                                   className={`w-1.5 h-1.5 rounded-full ${
//                                     STATUS_META[order.status]?.dot
//                                   }`}
//                                 />
//                                 {STATUS_META[order.status]?.label || order.status}
//                               </span>
//                             </td>
//                             <td className="px-3 py-4 whitespace-nowrap text-right text-[13px] md:text-sm font-medium text-[var(--color-text-primary)] tabular-nums">
//                               {formatCurrency(order.total)}
//                             </td>
//                             <td className="px-3 py-4 whitespace-nowrap text-xs text-[var(--color-text-secondary)]">
//                               {new Date(order.createdAt).toLocaleDateString(
//                                 "en-US",
//                                 { month: "short", day: "numeric", year: "numeric" },
//                               )}
//                             </td>
//                             <td className="px-3 py-4 text-right">
//                               <Link
//                                 href={`/dashboard/order/${order.id}`}
//                                 aria-label={`View order ${order.id}`}
//                                 className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
//                               >
//                                 <ArrowRight className="w-4 h-4" />
//                               </Link>
//                             </td>
//                           </tr>
//                         ))}
//                       </tbody>
//                     </table>
//                   </div>

//                   {/* Pagination */}
//                   <div className="flex flex-col sm:flex-row justify-between items-center text-sm text-[var(--color-text-secondary)] px-4 pb-5 gap-4">
//                     <span className="text-xs">
//                       Showing {startItem}-{endItem} of {total} orders
//                     </span>
//                     <div className="flex items-center gap-2">
//                       <button
//                         onClick={() => setPage((p) => Math.max(p - 1, 1))}
//                         disabled={page <= 1}
//                         className="px-4 py-2 bg-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] rounded-xl text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer"
//                       >
//                         Previous
//                       </button>
//                       <span className="text-xs tabular-nums">
//                         {page} of {totalPages}
//                       </span>
//                       <button
//                         onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
//                         disabled={page >= totalPages}
//                         className="px-4 py-2 bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white rounded-xl text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer"
//                       >
//                         Next
//                       </button>
//                     </div>
//                   </div>
//                 </>
//               )}
//             </div>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// };

// function formatTwelveMonths() {
//   const labels: string[] = [];
//   const now = new Date();
//   for (let i = 11; i >= 0; i--) {
//     const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
//     labels.push(d.toLocaleString("en-US", { month: "short", year: "2-digit" }));
//   }
//   return labels;
// }

// export default Main;

"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShoppingBag,
  Users,
  CheckCircle,
  ChevronDown,
  Banknote,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { useRouter } from "next/navigation";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import {
  getOrderStatsAction,
  getOrdersAction,
} from "@/src/actions/order.actions";
import { OrderListItem } from "../types";
import Link from "next/link";

const STATUS_META: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  pending: {
    label: "Pending",
    dot: "bg-yellow-500",
    badge:
      "bg-yellow-50 text-yellow-700 border-yellow-200/60 dark:bg-yellow-500/10 dark:border-yellow-500/20",
  },
  processing: {
    label: "Processing",
    dot: "bg-blue-500",
    badge:
      "bg-blue-50 text-blue-700 border-blue-200/60 dark:bg-blue-500/10 dark:border-blue-500/20",
  },
  fulfilled: {
    label: "Fulfilled",
    dot: "bg-emerald-500",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-500/10 dark:border-emerald-500/20",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-red-500",
    badge:
      "bg-red-50 text-red-700 border-red-200/60 dark:bg-red-500/10 dark:border-red-500/20",
  },
  abandoned: {
    label: "Abandoned",
    dot: "bg-gray-400",
    badge:
      "bg-gray-50 text-gray-600 border-gray-200/60 dark:bg-gray-500/10 dark:border-gray-500/20",
  },
};

const ORDER_STATUSES = [
  "pending",
  "processing",
  "fulfilled",
  "cancelled",
  "abandoned",
];

function formatCurrency(value: string | number) {
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return "NGN 0.00";
  return `NGN ${numeric.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function buildMonthlyData(orders: OrderListItem[], labels: string[]) {
  const counts = labels.map(() => 0);
  const map = new Map<string, number>();

  for (const order of orders) {
    const d = new Date(order.createdAt);
    const key = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
    map.set(key, (map.get(key) || 0) + 1);
  }

  labels.forEach((label, i) => {
    counts[i] = map.get(label) || 0;
  });

  return counts;
}

const Main: React.FC = () => {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15; // Increased density means we can show more rows comfortably

  const [stats, setStats] = useState({
    totalOrders: 0,
    totalVolume: 0,
    customers: 0,
    fulfilled: 0,
    statusCounts: {} as Record<string, number>,
  });
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [listLoading, setListLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monthLabels = useMemo(() => formatTwelveMonths(), []);
  const [allForChart, setAllForChart] = useState<OrderListItem[]>([]);

  const fetchStats = useCallback(async () => {
    try {
      const data = await getOrderStatsAction();
      setStats(data);
    } catch (err: any) {
      console.error("stats error", err);
    }
  }, []);

  const fetchChartData = useCallback(async () => {
    try {
      const data = await getOrdersAction({ page: 1, pageSize: 200 });
      setAllForChart(data.results);
    } catch (err) {
      // Non-blocking
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    setListLoading(true);
    setError(null);
    try {
      const data = await getOrdersAction({
        page,
        pageSize,
        search: searchTerm,
        status: activeTab,
      });
      setOrders(data.results);
      setTotal(data.count);
    } catch (err: any) {
      setError(err.message || "Failed to load orders.");
    } finally {
      setListLoading(false);
    }
  }, [page, searchTerm, activeTab]);

  useEffect(() => {
    fetchStats();
    fetchChartData();
  }, [fetchStats, fetchChartData]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);
  const monthlyCounts = useMemo(
    () => buildMonthlyData(allForChart, monthLabels),
    [allForChart, monthLabels],
  );
  const maxMonthly = Math.max(1, ...monthlyCounts);

  const statCards = [
    {
      icon: ShoppingBag,
      label: "Total Orders",
      value: stats.totalOrders.toLocaleString(),
      iconColor: "text-blue-500",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      icon: Banknote,
      label: "Total Volume",
      value: formatCurrency(stats.totalVolume),
      iconColor: "text-purple-500",
      bg: "bg-purple-50 dark:bg-purple-500/10",
    },
    {
      icon: Users,
      label: "Customers",
      value: stats.customers.toLocaleString(),
      iconColor: "text-orange-500",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      icon: CheckCircle,
      label: "Fulfilled",
      value: stats.fulfilled.toLocaleString(),
      iconColor: "text-emerald-500",
      bg: "bg-emerald-50 dark:bg-emerald-500/10",
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)]">
      {/* Top Header */}
      <header className="sticky top-0 bg-[var(--color-bg-primary)] border-b border-[var(--color-border-default)] px-4 py-3 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/order">
              <span className="font-medium  text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span>›</span>
            <span>Carts</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            <span className="text-sm font-medium">Quick Actions</span>
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
      </header>

      <div className="bg-[var(--color-bg-surface)] px-4 sm:px-6 pt-6 pb-3 border-b border-[var(--color-border-default)]">
        <h2 className="font-semibold text-xl text-[var(--color-text-primary)] tracking-tight">
          Orders
        </h2>
        <p className="text-[13px] text-[var(--color-text-muted)] mt-1">
          Monitor, fulfill, and manage your recent customer orders.
        </p>
      </div>

      {/* Main Container */}
      <div className="px-4 sm:px-6 pt-6 pb-24 space-y-6 bg-[var(--color-bg-secondary)]">
        {/* Top Widgets Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Stats Cards (3/4 width on desktop) */}
          <div className="lg:col-span-3 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {statCards.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <div
                  key={index}
                  className="p-4 bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl shadow-xs flex flex-col justify-between"
                >
                  <div className="flex justify-between items-center mb-3">
                    <div className="text-[11px] font-medium text-[var(--color-text-muted)] uppercase tracking-wider">
                      {stat.label}
                    </div>
                    <div
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${stat.bg} ${stat.iconColor}`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </div>
                  </div>
                  <div className="text-xl font-semibold text-[var(--color-text-primary)] tabular-nums tracking-tight">
                    {stat.value}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mini Chart (1/4 width on desktop) */}
          <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl p-4 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-[13px] font-semibold text-[var(--color-text-primary)]">
                  Volume
                </h3>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                  12 months
                </p>
              </div>
              <TrendingUp className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            </div>

            <div className="flex-1 flex items-end gap-1 h-16 border-b border-[var(--color-border-default)]/60 pb-1 relative group">
              {monthLabels.map((label, i) => {
                const count = monthlyCounts[i];
                const height = Math.round((count / maxMonthly) * 100);
                return (
                  <div
                    key={label}
                    className="flex-1 flex flex-col items-center justify-end h-full relative"
                  >
                    <div className="absolute -top-7 bg-[var(--color-text-primary)] text-[var(--color-bg-primary)] text-[10px] py-0.5 px-1.5 rounded font-medium opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10 hidden sm:block shadow-sm">
                      {count}
                    </div>
                    <div
                      className={`w-full max-w-[12px] rounded-t-[2px] transition-all duration-300 ease-out ${
                        count > 0
                          ? "bg-[var(--color-brand-primary)] opacity-80 hover:opacity-100"
                          : "bg-[var(--color-border-default)]"
                      }`}
                      style={{ height: `${Math.max(height, 2)}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between mt-1.5">
              <span className="text-[9px] font-medium text-[var(--color-text-muted)] uppercase">
                {monthLabels[0]}
              </span>
              <span className="text-[9px] font-medium text-[var(--color-text-muted)] uppercase">
                {monthLabels[monthLabels.length - 1]}
              </span>
            </div>
          </div>
        </div>

        {/* Data Table Section */}
        <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-strong)] rounded-xl shadow-sm overflow-hidden flex flex-col">
          {/* Dense Table Toolbar */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 p-3 border-b border-[var(--color-border-default)] bg-[var(--color-bg-secondary)]/30">
            {/* Linear-style Segmented Control */}
            <div className="inline-flex p-0.5 bg-[var(--color-bg-secondary)] rounded-md overflow-x-auto no-scrollbar max-w-full border border-[var(--color-border-strong)]">
              {ORDER_STATUSES.map((status) => (
                <button
                  key={status}
                  onClick={() => setActiveTab(status)}
                  className={`px-3 py-1.5 text-[12px] font-medium rounded-[4px] transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                    activeTab === status
                      ? "bg-white dark:bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  {STATUS_META[status].label}
                  <span
                    className={`px-1.5 py-0.5 rounded-sm text-[10px] tabular-nums ${
                      activeTab === status
                        ? "bg-[var(--color-bg-secondary)]"
                        : "bg-black/5 dark:bg-white/10"
                    }`}
                  >
                    {stats.statusCounts[status] || 0}
                  </span>
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="w-full md:w-56 shrink-0">
              <FloatingLabelInput
                type="text"
                name="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search orders..."
              />
            </div>
          </div>

          {/* Table Content */}
          <div className="min-h-[450px]">
            {listLoading ? (
              <div className="flex flex-col items-center justify-center h-[450px] text-[var(--color-text-muted)]">
                <Loader2 className="w-5 h-5 animate-spin text-[var(--color-brand-primary)] mb-3" />
                <span className="text-[13px]">Loading records...</span>
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-[450px]">
                <div className="bg-red-50 text-red-600 px-3 py-2 rounded-md text-[13px] border border-red-100">
                  {error}
                </div>
              </div>
            ) : orders.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[450px] text-center px-4">
                <div className="w-12 h-12 bg-[var(--color-bg-secondary)] rounded-xl flex items-center justify-center mb-3 border border-[var(--color-border-default)]">
                  <ShoppingBag className="w-5 h-5 text-[var(--color-text-muted)]" />
                </div>
                <h3 className="text-[14px] font-medium text-[var(--color-text-primary)] mb-1">
                  No {STATUS_META[activeTab].label.toLowerCase()} orders
                </h3>
                <p className="text-[13px] text-[var(--color-text-muted)] max-w-sm">
                  There are currently no records matching this status.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[768px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border-default)]">
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 w-24">
                        Order ID
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Customer
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Status
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Items
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 text-right">
                        Total
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 w-32">
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border-default)]">
                    {orders.map((order) => (
                      <tr
                        key={order.id}
                        role="link"
                        tabIndex={0}
                        aria-label={`View order ${order.reference || order.id}`}
                        onClick={() =>
                          router.push(`/dashboard/order/${order.id}`)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(`/dashboard/order/${order.id}`);
                          }
                        }}
                        className="hover:bg-[var(--color-bg-secondary)] transition-colors cursor-pointer focus:outline-none focus-visible:bg-[var(--color-bg-secondary)]"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[13px] font-medium text-[var(--color-text-primary)] tabular-nums">
                            {order.reference || order.id.slice(0, 8)}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-[13px] font-medium text-[var(--color-text-primary)]">
                              {order.customer?.name || "Guest Checkout"}
                            </span>
                            <span className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                              {order.customer?.phone || "No phone provided"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[10px] font-medium border ${
                              STATUS_META[order.status]?.badge
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${STATUS_META[order.status]?.dot}`}
                            />
                            {STATUS_META[order.status]?.label || order.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[13px] text-[var(--color-text-secondary)] tabular-nums">
                          {order.itemsCount}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <span className="text-[13px] font-medium text-[var(--color-text-primary)] tabular-nums">
                            {formatCurrency(order.total)}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[12px] text-[var(--color-text-secondary)] tabular-nums">
                          {new Date(order.createdAt).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            },
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Compact Pagination */}
          {!listLoading && orders.length > 0 && (
            <div className="flex justify-between items-center px-4 py-2.5 border-t border-[var(--color-border-default)] bg-[var(--color-bg-surface)]">
              <span className="text-[12px] text-[var(--color-text-muted)]">
                Showing{" "}
                <span className="font-medium text-[var(--color-text-primary)]">
                  {startItem}
                </span>{" "}
                –{" "}
                <span className="font-medium text-[var(--color-text-primary)]">
                  {endItem}
                </span>{" "}
                of{" "}
                <span className="font-medium text-[var(--color-text-primary)]">
                  {total}
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page <= 1}
                  className="px-2.5 py-1 border border-[var(--color-border-strong)] bg-white dark:bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-secondary)] dark:hover:bg-[var(--color-border-default)] text-[var(--color-text-primary)] rounded-[4px] text-[12px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                >
                  Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={page >= totalPages}
                  className="px-2.5 py-1 border border-[var(--color-border-strong)] bg-white dark:bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-secondary)] dark:hover:bg-[var(--color-border-default)] text-[var(--color-text-primary)] rounded-[4px] text-[12px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function formatTwelveMonths() {
  const labels: string[] = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    labels.push(d.toLocaleString("en-US", { month: "short", year: "2-digit" }));
  }
  return labels;
}

export default Main;
