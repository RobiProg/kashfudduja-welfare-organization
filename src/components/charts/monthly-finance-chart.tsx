"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export interface MonthlyChartPoint {
  month: string;
  revenue: number;
  expense: number;
}

export function MonthlyFinanceChart({
  data,
  title = 'Monthly Revenue vs Expense / Distribution',
}: {
  data: MonthlyChartPoint[];
  title?: string;
}) {
  const labels = data.map((d) => d.month);

  const chartData = {
    labels,
    datasets: [
      {
        label: 'Revenue (BDT)',
        data: data.map((d) => d.revenue),
        backgroundColor: '#059669',
        hoverBackgroundColor: '#047857',
        borderRadius: 5,
        barPercentage: 0.72,
      },
      {
        label: 'Expense / Distribution (BDT)',
        data: data.map((d) => d.expense),
        backgroundColor: '#cbd5e1',
        hoverBackgroundColor: '#94a3b8',
        borderRadius: 5,
        barPercentage: 0.72,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        align: 'end' as const,
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          boxWidth: 8,
          color: '#475569',
          font: { size: 12 },
        },
      },
      title: {
        display: false,
        text: title,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#64748b', font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        border: { display: false },
        grid: { color: '#f1f5f9' },
        ticks: { color: '#64748b', font: { size: 11 } },
      },
    },
  };

  return (
    <div className="h-72 w-full">
      <Bar data={chartData} options={options} />
    </div>
  );
}
