import { Document, Page, Text, View, StyleSheet, pdf } from '@react-pdf/renderer';
import { formatCurrency } from './utils';

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#000',
    paddingBottom: 10,
  },
  logo: { fontSize: 18, fontWeight: 'bold', color: '#1e3a8a' },
  title: { fontSize: 16, fontWeight: 'bold', marginTop: 16, marginBottom: 12, textAlign: 'center' },
  section: { marginBottom: 12 },
  label: { fontSize: 9, color: '#666', textTransform: 'uppercase' },
  value: { fontSize: 11, marginTop: 2 },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#ddd',
    fontSize: 11,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 2,
    borderTopColor: '#000',
    fontWeight: 'bold',
    fontSize: 13,
  },
  footer: {
    marginTop: 30,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#000',
    fontSize: 9,
    color: '#666',
    textAlign: 'center',
  },
  reversed: { color: '#dc2626', fontWeight: 'bold', fontSize: 12, textAlign: 'center' },
});

export interface ReceiptData {
  receiptNumber: string;
  date: string;
  kind: string;
  status: string;
  donorName?: string;
  donorEmail?: string;
  donorPhone?: string;
  memberName?: string;
  memberId?: string;
  amount: number;
  method: string;
  fundName: string;
  purpose?: string;
  category?: string;
  counterpartyName?: string;
  isReversed?: boolean;
}

export function ReceiptDocument({ data }: { data: ReceiptData }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.logo}>Kashfudduja Welfare Organization</Text>
          <View>
            <Text style={{ fontSize: 11, fontWeight: 'bold' }}>Receipt</Text>
            <Text style={{ fontSize: 9, color: '#666' }}>{data.date}</Text>
          </View>
        </View>

        {data.isReversed && <Text style={styles.reversed}>(REVERSED)</Text>}

        <Text style={styles.title}>Official Receipt</Text>

        <View style={styles.section}>
          <Text style={styles.label}>Receipt Number</Text>
          <Text style={styles.value}>{data.receiptNumber}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Transaction Type</Text>
          <Text style={styles.value}>{data.kind}</Text>
        </View>

        {data.memberName && (
          <View style={styles.section}>
            <Text style={styles.label}>Member</Text>
            <Text style={styles.value}>
              {data.memberName} {data.memberId ? `(${data.memberId})` : ''}
            </Text>
          </View>
        )}

        {data.donorName && (
          <View style={styles.section}>
            <Text style={styles.label}>Donor</Text>
            <Text style={styles.value}>{data.donorName}</Text>
            {data.donorEmail && <Text style={styles.value}>{data.donorEmail}</Text>}
            {data.donorPhone && <Text style={styles.value}>{data.donorPhone}</Text>}
          </View>
        )}

        {data.counterpartyName && (
          <View style={styles.section}>
            <Text style={styles.label}>Counterparty</Text>
            <Text style={styles.value}>{data.counterpartyName}</Text>
          </View>
        )}

        {data.purpose && (
          <View style={styles.section}>
            <Text style={styles.label}>Purpose</Text>
            <Text style={styles.value}>{data.purpose}</Text>
          </View>
        )}

        {data.category && (
          <View style={styles.section}>
            <Text style={styles.label}>Category</Text>
            <Text style={styles.value}>{data.category}</Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.label}>Fund</Text>
          <Text style={styles.value}>{data.fundName}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Payment Method</Text>
          <Text style={styles.value}>{data.method}</Text>
        </View>

        <View style={styles.amountRow}>
          <Text>Amount</Text>
          <Text>{formatCurrency(data.amount)}</Text>
        </View>

        <View style={styles.totalRow}>
          <Text>Total</Text>
          <Text>{formatCurrency(data.amount)}</Text>
        </View>

        <View style={styles.footer}>
          <Text>Kashfudduja Welfare Organization</Text>
          <Text>This is a computer-generated receipt. No signature required.</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function generateReceiptPdf(data: ReceiptData): Promise<Uint8Array> {
  const doc = <ReceiptDocument data={data} />;
  const stream = await pdf(doc).toBuffer();
  if (stream instanceof Uint8Array || Buffer.isBuffer(stream)) {
    return new Uint8Array(stream);
  }
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream as unknown as AsyncIterable<Uint8Array | string>) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

export async function generateReceiptBlob(data: ReceiptData): Promise<Blob> {
  const buffer = await generateReceiptPdf(data);
  return new Blob([buffer as unknown as ArrayBuffer], { type: 'application/pdf' });
}
