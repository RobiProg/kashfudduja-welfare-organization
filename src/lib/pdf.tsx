import { Document, Page, Text, View, StyleSheet, Font, pdf } from '@react-pdf/renderer';
import { formatCurrency } from './utils';

Font.register({
  family: 'NotoSans',
  fonts: [
    { src: 'https://fonts.gstatic.com/s/notosans/v36/o-0IIpQoyXQa2RxT7-5r5TRA.woff2', fontWeight: 400 },
    { src: 'https://fonts.gstatic.com/s/notosans/v36/o-0NIpQoyXQa2RxT7-5r4SLQE4eL.woff2', fontWeight: 700 },
  ],
});

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'NotoSans' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: '#000', paddingBottom: 10 },
  logo: { fontSize: 24, fontWeight: 'bold', color: '#1e3a8a' },
  title: { fontSize: 18, fontWeight: 'bold', marginTop: 20, marginBottom: 10, textAlign: 'center' },
  receiptNumber: { fontSize: 14, textAlign: 'center', marginBottom: 20 },
  section: { marginBottom: 15 },
  label: { fontSize: 10, color: '#666', textTransform: 'uppercase' },
  value: { fontSize: 12 },
  amountRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#ddd' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 2, borderTopColor: '#000', fontWeight: 'bold', fontSize: 14 },
  footer: { marginTop: 30, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#000', fontSize: 10, color: '#666', textAlign: 'center' },
  reversed: { color: '#dc2626', fontWeight: 'bold', fontSize: 12 },
});

interface ReceiptData {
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
            <Text>Receipt</Text>
            <Text style={{ fontSize: 10, color: '#666' }}>{data.date}</Text>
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
            <Text style={styles.value}>{data.memberName} {data.memberId ? `(${data.memberId})` : ''}</Text>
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
  const buffer = await pdf(doc).toBuffer();
  return buffer as unknown as Uint8Array;
}

export async function generateReceiptBlob(data: ReceiptData): Promise<Blob> {
  const buffer = await generateReceiptPdf(data);
  return new Blob([buffer as unknown as ArrayBuffer], { type: 'application/pdf' });
}