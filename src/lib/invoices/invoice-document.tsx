import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { InvoiceData } from "./invoice.types";
import { formatDateLong, formatMoneyPdf } from "./format";
import {
  INVOICE_PAYMENT_LABELS,
  INVOICE_STATUS_LABELS,
  type InvoicePaymentStatus,
} from "./status";

const PAYMENT_BADGE_COLORS: Record<
  InvoicePaymentStatus,
  { bg: string; fg: string }
> = {
  paid: { bg: "#047857", fg: "#FFFFFF" },
  partially_paid: { bg: "#B45309", fg: "#FFFFFF" },
  unpaid: { bg: "#B45309", fg: "#FFFFFF" },
  refunded: { bg: "#332F2D", fg: "#FFFFFF" },
  partially_refunded: { bg: "#332F2D", fg: "#FFFFFF" },
};

function formatPaymentProviderLabel(provider: string | null | undefined): string {
  const normalized = (provider ?? "").trim().toLowerCase();
  if (!normalized) return "Standard Checkout";
  if (normalized === "paystack") return "Paystack";
  if (normalized === "bachs") return "Bachs";
  if (normalized === "cash_on_delivery" || normalized === "pod") {
    return "Pay on Delivery";
  }
  return (
    normalized.charAt(0).toUpperCase() + normalized.slice(1).replace(/_/g, " ")
  );
}

function getStoreInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const styles = StyleSheet.create({
  page: {
    padding: 28,
    backgroundColor: "#F5F6F8",
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: "#111827",
  },
  card: {
    backgroundColor: "#FFFFFF",
  },

  // Document Header
  header: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  logoWrap: {
    flexShrink: 0,
    justifyContent: "center",
  },
  logoImage: {
    height: 42,
    maxWidth: 150,
    objectFit: "contain",
    objectPosition: "left center",
  },
  logoFallback: {
    width: 40,
    height: 40,
    backgroundColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
  },
  logoFallbackText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "bold",
  },
  headerRight: {
    flex: 1,
    alignItems: "flex-end",
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  invoiceOverline: {
    fontSize: 7.5,
    fontWeight: "bold",
    color: "#71717A",
    letterSpacing: 0.9,
  },
  statusBadge: {
    paddingVertical: 3,
    paddingHorizontal: 7,
  },
  statusBadgeText: {
    fontSize: 8,
    fontWeight: "bold",
  },
  lifecycleBadge: {
    paddingVertical: 3,
    paddingHorizontal: 6,
    backgroundColor: "#F4F5F7",
  },
  lifecycleBadgeText: {
    fontSize: 8,
    color: "#332F2D",
  },
  invoiceNumber: {
    marginTop: 5,
    fontSize: 15,
    fontWeight: "bold",
    color: "#111827",
  },

  // Key Metadata Strip
  metaStrip: {
    backgroundColor: "#F8FAFC",
    paddingVertical: 11,
    paddingHorizontal: 20,
    flexDirection: "row",
    gap: 12,
  },
  metaCell: {
    width: "25%",
  },
  overline: {
    fontSize: 7.5,
    fontWeight: "bold",
    color: "#71717A",
    letterSpacing: 0.7,
  },
  metaValue: {
    marginTop: 4,
    fontSize: 9.5,
    color: "#111827",
  },
  metaValueBold: {
    marginTop: 4,
    fontSize: 9.5,
    fontWeight: "bold",
    color: "#111827",
  },
  metaSubValue: {
    marginTop: 2,
    fontSize: 8,
    color: "#71717A",
  },

  // From & Billed To
  partiesGrid: {
    flexDirection: "row",
  },
  partyColLeft: {
    width: "50%",
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  partyColRight: {
    width: "50%",
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  partyName: {
    marginTop: 5,
    marginBottom: 4,
    fontSize: 10.5,
    fontWeight: "bold",
    color: "#111827",
  },
  partyLine: {
    fontSize: 9,
    color: "#52525B",
    marginBottom: 2.5,
    lineHeight: 1.35,
  },

  // Items Table
  itemsHeaderBar: {
    paddingVertical: 9,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  itemsCountText: {
    fontSize: 8.5,
    color: "#71717A",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  tableRowAlt: {
    backgroundColor: "#FAFAFB",
  },
  colItem: {
    width: "50%",
    paddingRight: 8,
  },
  colQty: {
    width: "12%",
    textAlign: "center",
    color: "#52525B",
  },
  colPrice: {
    width: "18%",
    textAlign: "right",
    color: "#52525B",
  },
  colTotal: {
    width: "20%",
    textAlign: "right",
    fontWeight: "bold",
    color: "#111827",
  },
  itemName: {
    fontSize: 9.5,
    fontWeight: "bold",
    color: "#111827",
    lineHeight: 1.35,
  },
  optionBadgeWrap: {
    flexDirection: "row",
    marginTop: 4,
  },
  optionBadge: {
    backgroundColor: "#F4F5F7",
    paddingVertical: 2,
    paddingHorizontal: 6,
    fontSize: 7.5,
    color: "#332F2D",
  },
  strikePrice: {
    marginTop: 2,
    fontSize: 8,
    color: "#9CA3AF",
    textDecoration: "line-through",
  },

  // Totals & Notes
  summarySection: {
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  summaryCard: {
    width: 230,
    alignSelf: "flex-end",
    backgroundColor: "#F8FAFC",
    padding: 12,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 9,
    color: "#52525B",
  },
  summaryValue: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#111827",
    textAlign: "right",
  },
  summaryTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingTop: 6,
    marginTop: 4,
  },
  summaryTotalLabel: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#111827",
  },
  summaryTotalValue: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#111827",
    textAlign: "right",
  },
  noteCard: {
    marginTop: 12,
    backgroundColor: "#F8FAFC",
    padding: 10,
  },
  noteText: {
    marginTop: 4,
    fontSize: 9,
    color: "#332F2D",
    lineHeight: 1.45,
  },

  // Card Footer & Attribution
  cardFooter: {
    backgroundColor: "#F8FAFC",
    paddingVertical: 10,
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardFooterText: {
    fontSize: 8.5,
    color: "#71717A",
  },
  attribution: {
    marginTop: 14,
    textAlign: "center",
    fontSize: 8.5,
    color: "#71717A",
  },
});

export const InvoiceDocument = ({ invoice }: { invoice: InvoiceData }) => {
  const orderRef = invoice.order.reference || invoice.order.id.slice(0, 8);
  const storeLocationLine =
    [invoice.store.address, invoice.store.location].filter(Boolean).join(" · ") ||
    invoice.store.website;
  const totalUnits = invoice.items.reduce((sum, item) => sum + item.quantity, 0);
  const badgeStyle = PAYMENT_BADGE_COLORS[invoice.paymentStatus];
  const paymentLabel = INVOICE_PAYMENT_LABELS[invoice.paymentStatus];
  const statusLabel = INVOICE_STATUS_LABELS[invoice.status];
  const providerLabel = formatPaymentProviderLabel(invoice.payment.provider);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.card}>
          {/* Document Header */}
          <View style={styles.header}>
            <View style={styles.logoWrap}>
              {invoice.store.logo ? (
                /* eslint-disable-next-line jsx-a11y/alt-text */
                <Image src={invoice.store.logo} style={styles.logoImage} />
              ) : (
                <View style={styles.logoFallback}>
                  <Text style={styles.logoFallbackText}>
                    {getStoreInitials(invoice.store.name)}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.headerRight}>
              <View style={styles.headerTopRow}>
                <Text style={styles.invoiceOverline}>INVOICE</Text>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: badgeStyle.bg },
                  ]}
                >
                  <Text
                    style={[styles.statusBadgeText, { color: badgeStyle.fg }]}
                  >
                    {paymentLabel}
                  </Text>
                </View>
                {invoice.status !== "issued" && (
                  <View style={styles.lifecycleBadge}>
                    <Text style={styles.lifecycleBadgeText}>{statusLabel}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.invoiceNumber}>{invoice.number}</Text>
            </View>
          </View>

          {/* Key Metadata Strip */}
          <View style={styles.metaStrip}>
            <View style={styles.metaCell}>
              <Text style={styles.overline}>ISSUED</Text>
              <Text style={styles.metaValue}>
                {formatDateLong(invoice.issueDate)}
              </Text>
            </View>

            <View style={styles.metaCell}>
              <Text style={styles.overline}>ORDER REF</Text>
              <Text style={styles.metaValueBold}>#{orderRef}</Text>
            </View>

            <View style={styles.metaCell}>
              <Text style={styles.overline}>PAYMENT</Text>
              <Text style={styles.metaValue}>{providerLabel}</Text>
              {invoice.payment.paidAt && (
                <Text style={styles.metaSubValue}>
                  {formatDateLong(invoice.payment.paidAt)}
                </Text>
              )}
            </View>

            <View style={styles.metaCell}>
              <Text style={styles.overline}>DELIVERY ZONE</Text>
              <Text style={styles.metaValue}>
                {invoice.delivery?.location || "Standard Delivery"}
              </Text>
            </View>
          </View>

          {/* From (Store) & Billed To (Customer) */}
          <View style={styles.partiesGrid}>
            <View style={styles.partyColLeft}>
              <Text style={styles.overline}>FROM</Text>
              <Text style={styles.partyName}>{invoice.store.name}</Text>
              {storeLocationLine && (
                <Text style={styles.partyLine}>{storeLocationLine}</Text>
              )}
              {invoice.store.phone && (
                <Text style={styles.partyLine}>{invoice.store.phone}</Text>
              )}
              {invoice.store.email && (
                <Text style={styles.partyLine}>{invoice.store.email}</Text>
              )}
            </View>

            <View style={styles.partyColRight}>
              <Text style={styles.overline}>BILLED TO</Text>
              <Text style={styles.partyName}>{invoice.customer.name}</Text>
              {invoice.customer.phone && (
                <Text style={styles.partyLine}>{invoice.customer.phone}</Text>
              )}
              {invoice.customer.email && (
                <Text style={styles.partyLine}>{invoice.customer.email}</Text>
              )}
              {invoice.customer.address && (
                <Text style={styles.partyLine}>{invoice.customer.address}</Text>
              )}
            </View>
          </View>

          {/* Line Items */}
          <View style={styles.itemsHeaderBar}>
            <Text style={styles.overline}>ITEMS</Text>
            <Text style={styles.itemsCountText}>
              {totalUnits} {totalUnits === 1 ? "unit" : "units"} ·{" "}
              {invoice.items.length}{" "}
              {invoice.items.length === 1 ? "item" : "items"}
            </Text>
          </View>

          <View style={styles.tableHeader}>
            <Text style={[styles.overline, styles.colItem]}>ITEM</Text>
            <Text style={[styles.overline, styles.colQty]}>QTY</Text>
            <Text style={[styles.overline, styles.colPrice]}>UNIT PRICE</Text>
            <Text style={[styles.overline, styles.colTotal]}>TOTAL</Text>
          </View>

          {invoice.items.map((item, idx) => {
            const isAltRow = idx % 2 === 1;
            return (
              <View
                key={item.id || idx}
                wrap={false}
                style={
                  isAltRow ? [styles.tableRow, styles.tableRowAlt] : styles.tableRow
                }
              >
                <View style={styles.colItem}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  {item.option && item.option !== "default" && (
                    <View style={styles.optionBadgeWrap}>
                      <Text style={styles.optionBadge}>{item.option}</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.colQty}>{item.quantity}</Text>

                <View style={styles.colPrice}>
                  <Text>{formatMoneyPdf(item.unitPrice, invoice.currency)}</Text>
                  {item.listPrice > item.unitPrice && (
                    <Text style={styles.strikePrice}>
                      {formatMoneyPdf(item.listPrice, invoice.currency)}
                    </Text>
                  )}
                </View>

                <Text style={styles.colTotal}>
                  {formatMoneyPdf(item.lineTotal, invoice.currency)}
                </Text>
              </View>
            );
          })}

          {/* Totals & Notes */}
          <View style={styles.summarySection} wrap={false}>
            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>
                  {formatMoneyPdf(invoice.subtotal, invoice.currency)}
                </Text>
              </View>

              {invoice.discount > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: "#047857" }]}>
                    Discount
                  </Text>
                  <Text style={[styles.summaryValue, { color: "#047857" }]}>
                    -{formatMoneyPdf(invoice.discount, invoice.currency)}
                  </Text>
                </View>
              )}

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Shipping</Text>
                <Text style={styles.summaryValue}>
                  {invoice.shippingFee > 0
                    ? formatMoneyPdf(invoice.shippingFee, invoice.currency)
                    : "Free"}
                </Text>
              </View>

              {invoice.tax > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Tax</Text>
                  <Text style={styles.summaryValue}>
                    {formatMoneyPdf(invoice.tax, invoice.currency)}
                  </Text>
                </View>
              )}

              <View style={styles.summaryTotalRow}>
                <Text style={styles.summaryTotalLabel}>Total</Text>
                <Text style={styles.summaryTotalValue}>
                  {formatMoneyPdf(invoice.total, invoice.currency)}
                </Text>
              </View>

              {invoice.amountPaid > 0 && (
                <View
                  style={[styles.summaryRow, { marginTop: 6, marginBottom: 0 }]}
                >
                  <Text style={[styles.summaryLabel, { color: "#047857" }]}>
                    Amount paid
                  </Text>
                  <Text style={[styles.summaryValue, { color: "#047857" }]}>
                    {formatMoneyPdf(invoice.amountPaid, invoice.currency)}
                  </Text>
                </View>
              )}

              {invoice.amountDue > 0 && (
                <View
                  style={[styles.summaryRow, { marginTop: 5, marginBottom: 0 }]}
                >
                  <Text style={[styles.summaryLabel, { color: "#B45309" }]}>
                    Amount due
                  </Text>
                  <Text style={[styles.summaryValue, { color: "#B45309" }]}>
                    {formatMoneyPdf(invoice.amountDue, invoice.currency)}
                  </Text>
                </View>
              )}
            </View>

            {invoice.notes && invoice.notes.trim().length > 0 && (
              <View style={styles.noteCard}>
                <Text style={styles.overline}>NOTE</Text>
                <Text style={styles.noteText}>{invoice.notes}</Text>
              </View>
            )}
          </View>

          {/* Card Footer */}
          <View style={styles.cardFooter}>
            <Text style={styles.cardFooterText}>
              {statusLabel} · {invoice.store.name}
            </Text>
            <Text style={styles.cardFooterText}>
              Thank you for your business.
            </Text>
          </View>
        </View>

        <Text style={styles.attribution} fixed>
          Storefront by SellExplore
        </Text>
      </Page>
    </Document>
  );
};
