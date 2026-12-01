import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import type { InvoiceData } from './invoice.types';
import { formatMoneyPdf, formatDateLong } from './format';

// Create styles using Flexbox
const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', fontSize: 10, color: '#374151' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 40 },
  storeName: { fontSize: 20, fontWeight: 'bold', color: '#111827', marginBottom: 4 },
  storeDetails: { color: '#6b7280', fontSize: 9 },
  invoiceTitle: { fontSize: 16, fontWeight: 'bold', color: '#111827', textAlign: 'right' },
  invoiceSub: { fontSize: 10, color: '#6b7280', textAlign: 'right', marginTop: 4 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#e5e7eb', marginBottom: 20 },
  billToSection: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 30 },
  sectionTitle: { fontSize: 8, fontWeight: 'bold', color: '#9ca3af', marginBottom: 8 },
  boldText: { fontWeight: 'bold', color: '#111827', marginBottom: 4 },
  text: { color: '#4b5563', marginBottom: 2 },
  
  // Table Styles
  table: { width: '100%', marginBottom: 30 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#f9fafb', padding: 8, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  colItem: { width: '50%' },
  colQty: { width: '15%', textAlign: 'center' },
  colPrice: { width: '15%', textAlign: 'right' },
  colTotal: { width: '20%', textAlign: 'right' },
  
  // Summary Styles
  summarySection: { alignItems: 'flex-end' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', width: 200, marginBottom: 8 },
  summaryText: { color: '#6b7280' },
  summaryValue: { color: '#111827', textAlign: 'right' },
  summaryTotalRow: { flexDirection: 'row', justifyContent: 'space-between', width: 200, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#e5e7eb', marginTop: 4 },
  summaryTotalText: { fontWeight: 'bold', color: '#111827' },
  
  footer: { position: 'absolute', bottom: 40, left: 40, right: 40, textAlign: 'center', color: '#9ca3af', fontSize: 8 }
});

export const InvoiceDocument = ({ invoice }: { invoice: InvoiceData }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      
      {/* Header */}
      <View style={styles.header}>
        <View style={{ width: '60%' }}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {invoice.store.logo && <Image src={invoice.store.logo} style={{ width: 40, height: 40, marginBottom: 8, borderRadius: 4 }} />}
          <Text style={styles.storeName}>{invoice.store.name}</Text>
          <Text style={styles.storeDetails}>
            {[invoice.store.address, invoice.store.location, invoice.store.email].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <View style={{ width: '40%' }}>
          <Text style={styles.invoiceTitle}>INVOICE</Text>
          <Text style={styles.invoiceSub}>{invoice.number}</Text>
          <Text style={styles.invoiceSub}>Issued: {formatDateLong(invoice.issueDate)}</Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Bill To */}
      <View style={styles.billToSection}>
        <View style={{ width: '50%' }}>
          <Text style={styles.sectionTitle}>BILLED TO</Text>
          <Text style={styles.boldText}>{invoice.customer.name}</Text>
          {invoice.customer.phone && <Text style={styles.text}>{invoice.customer.phone}</Text>}
          {invoice.customer.email && <Text style={styles.text}>{invoice.customer.email}</Text>}
          {invoice.customer.address && <Text style={styles.text}>{invoice.customer.address}</Text>}
        </View>
        <View style={{ width: '50%', alignItems: 'flex-end' }}>
            <Text style={styles.sectionTitle}>ORDER DETAILS</Text>
            <Text style={styles.text}>Order #{invoice.order.reference || invoice.order.id.slice(0, 8)}</Text>
            <Text style={styles.text}>Currency: {invoice.currency}</Text>
        </View>
      </View>

      {/* Table */}
      <View style={styles.table}>
        <View style={styles.tableHeader}>
          <Text style={[styles.sectionTitle, styles.colItem, { marginBottom: 0 }]}>ITEM</Text>
          <Text style={[styles.sectionTitle, styles.colQty, { marginBottom: 0 }]}>QTY</Text>
          <Text style={[styles.sectionTitle, styles.colPrice, { marginBottom: 0 }]}>UNIT PRICE</Text>
          <Text style={[styles.sectionTitle, styles.colTotal, { marginBottom: 0 }]}>TOTAL</Text>
        </View>
        
        {invoice.items.map((item, i) => (
          <View key={i} style={styles.tableRow}>
            <View style={styles.colItem}>
                <Text style={styles.boldText}>{item.name}</Text>
                {item.option && <Text style={{ fontSize: 8, color: '#6b7280' }}>{item.option}</Text>}
            </View>
            <Text style={styles.colQty}>{item.quantity}</Text>
            <Text style={styles.colPrice}>{formatMoneyPdf(item.unitPrice, invoice.currency)}</Text>
            <Text style={styles.colTotal}>{formatMoneyPdf(item.lineTotal, invoice.currency)}</Text>
          </View>
        ))}
      </View>

      {/* Totals */}
      <View style={styles.summarySection}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>Subtotal</Text>
          <Text style={styles.summaryValue}>{formatMoneyPdf(invoice.subtotal, invoice.currency)}</Text>
        </View>
        
        {invoice.discount > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>Discount</Text>
            <Text style={[styles.summaryValue, { color: '#059669' }]}>-{formatMoneyPdf(invoice.discount, invoice.currency)}</Text>
          </View>
        )}
        
        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>Shipping</Text>
          <Text style={styles.summaryValue}>{formatMoneyPdf(invoice.shippingFee, invoice.currency)}</Text>
        </View>
        
        <View style={styles.summaryTotalRow}>
          <Text style={styles.summaryTotalText}>Total</Text>
          <Text style={styles.summaryTotalText}>{formatMoneyPdf(invoice.total, invoice.currency)}</Text>
        </View>

        {invoice.amountDue > 0 && (
          <View style={[styles.summaryTotalRow, { borderTopWidth: 0 }]}>
            <Text style={styles.summaryText}>Amount Due</Text>
            <Text style={[styles.summaryTotalText, { color: '#d97706' }]}>{formatMoneyPdf(invoice.amountDue, invoice.currency)}</Text>
          </View>
        )}
      </View>

      <Text style={styles.footer} fixed>
        {invoice.store.name} · Thank you for your business.
      </Text>
    </Page>
  </Document>
);