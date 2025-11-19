'use client';

import { useState, useEffect } from 'react';
import { PageLayout } from '@/components/PageLayout';
import { EditableTable } from '@/components/EditableTable';
import { Spinner } from '@/components/Spinner';
import { SearchFilter, SearchFilters } from '@/components/SearchFilter';
import type { Column } from '@/types/table';
import axios from '@/lib/axios';
import { Brand, PrintType } from '@/types/enum';

interface Sale {
  _id?: string;
  clientName: string;
  saleDate: string;
  name: string;
  quantity: number;
  unitPrice: number;
  memo: string;
  printType: string;
  setQuantity: number;
  createdAt?: string;
}

interface Product {
  _id: string;
  name: string;
  brand: string;
  stock: number;
}

interface Client {
  _id: string;
  name: string;
}

const columns = (products: Product[], clients: Client[]): Column<Sale>[] => [
  {
    key: 'saleDate',
    label: '매출 날짜',
    editable: true,
    inputType: 'date',
    width: '180px',
  },
  {
    key: 'clientName',
    label: '거래처',
    editable: true,
    inputType: 'select',
    width: '200px',
    options: [
      { label: '직접 입력', value: '__direct__' },
      ...clients.map((c) => ({
        label: c.name,
        value: c.name
      })),
    ],
  },
  {
    key: 'name',
    label: '제품명',
    editable: true,
    inputType: 'select',
    width: '300px',
    options: [
      { label: '직접 입력', value: '__direct__' },
      ...products.map((p) => ({
        label: `${p.name} (${Brand[p.brand as keyof typeof Brand] || p.brand}) - 재고: ${p.stock}개`,
        value: p.name
      })),
    ],
  },
  {
    key: 'quantity',
    label: '판매 건수',
    editable: true,
    width: '150px',
    render: (value) => `<span class="font-semibold">${value}건</span>`,
  },
  {
    key: 'setQuantity',
    label: '세트 개수',
    editable: true,
    inputType: 'select',
    width: '180px',
    options: [
      { label: '재고 관리 안 함', value: '0' },
      { label: '1개 (직접 입력)', value: '1' },
      { label: '2개 세트', value: '2' },
      { label: '3개 세트', value: '3' },
      { label: '4개 세트', value: '4' },
    ],
    render: (value) => {
      const labels: Record<string, string> = {
        '0': '재고 관리 안 함',
        '1': '1개',
        '2': '2개 세트',
        '3': '3개 세트',
        '4': '4개 세트',
      };
      const colors: Record<string, string> = {
        '0': 'bg-gray-100 text-gray-700 border-gray-200',
        '1': 'bg-blue-100 text-blue-700 border-blue-200',
        '2': 'bg-green-100 text-green-700 border-green-200',
        '3': 'bg-purple-100 text-purple-700 border-purple-200',
        '4': 'bg-orange-100 text-orange-700 border-orange-200',
      };
      return `<span class="inline-flex items-center px-2 py-1 rounded-lg text-xs font-semibold border ${
        colors[String(value)] || 'bg-gray-100 text-gray-800'
      }">${labels[String(value)] || value}</span>`;
    },
  },
  {
    key: 'unitPrice',
    label: '개당 가격',
    editable: true,
    width: '180px',
    render: (value) => `<span class="text-gray-700">${Number(value).toLocaleString()}원</span>`,
  },
  {
    key: 'totalPrice' as keyof Sale,
    label: '총 금액',
    editable: false,
    width: '200px',
    render: (value, row) => {
      const total = row.quantity * (row.setQuantity || 1) * row.unitPrice;
      return `<span class="text-lg font-black text-emerald-600">${total.toLocaleString()}원</span>`;
    },
  },
  {
    key: 'printType',
    label: '인쇄 유형',
    editable: true,
    inputType: 'select',
    width: '150px',
    options: Object.entries(PrintType).map(([label, value]) => ({ label, value })),
    render: (value) => {
      const colors: Record<string, string> = {
        나염: 'bg-gradient-to-r from-blue-100 to-cyan-100 text-blue-700 border-blue-200',
        자수: 'bg-gradient-to-r from-purple-100 to-pink-100 text-purple-700 border-purple-200',
        전사: 'bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 border-green-200',
      };

      const printLabel = Object.keys(PrintType).find(key => PrintType[key as keyof typeof PrintType] === value) || value;
      return `<span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
        colors[value] || 'bg-gray-100 text-gray-800'
      }">${printLabel}</span>`;
    },
  },
  {
    key: 'memo',
    label: '메모',
    editable: true,
    inputType: 'textarea',
    width: '400px',
  },
];

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);

  const fetchSales = async (filters?: SearchFilters) => {
    try {
      let url = '/sales';
      if (filters) {
        const params = new URLSearchParams();
        if (filters.startDate) params.append('startDate', filters.startDate);
        if (filters.endDate) params.append('endDate', filters.endDate);
        if (filters.name) params.append('name', filters.name);
        if (filters.brand) params.append('brand', filters.brand);
        if (params.toString()) url += `?${params.toString()}`;
      }
      const { data } = await axios.get(url);
      setSales(data);
    } catch (error) {
      console.error('Failed to fetch sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const { data } = await axios.get('/inventory');
      setProducts(data);
    } catch (error) {
      console.error('Failed to fetch products:', error);
    }
  };

  const fetchClients = async () => {
    try {
      const { data } = await axios.get('/clients');
      setClients(data);
    } catch (error) {
      console.error('Failed to fetch clients:', error);
    }
  };

  useEffect(() => {
    fetchSales();
    fetchProducts();
    fetchClients();
  }, []);

  const handleBatchEdit = async (changes: Array<{ id: string; updates: Partial<Sale> }>) => {
    try {
      // 배열로 변환하여 한 번에 전송
      const items = changes.map((change) => {
        const sale = sales.find((s) => (s._id || `temp-${sales.indexOf(s)}`) === change.id);
        if (!sale) return null;
        return { ...sale, ...change.updates };
      }).filter(Boolean);

      if (items?.length > 0) {
        await axios.put('/sales', items);
      }

      await fetchSales();
    } catch (error) {
      console.error('Failed to update sales:', error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`/sales?id=${id}`);

      await fetchSales();
    } catch (error) {
      console.error('Failed to delete sale:', error);
    }
  };

  const totalRevenue = sales.reduce((sum, s) => sum + s.quantity * s.unitPrice, 0);

  const handleAddSale = () => {
    if (!isEditMode) {
      alert('편집 모드를 먼저 활성화해주세요.');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const newSale: Sale = {
      saleDate: today,
      clientName: '',
      name: '',
      quantity: 0,
      unitPrice: 0,
      memo: '',
      printType: 'screen',
      setQuantity: 1, // 기본값: 직접 입력
    };

    setSales([newSale, ...sales]);
  };

  if (loading) {
    return (
      <PageLayout>
        <Spinner />
      </PageLayout>
    );
  }

  const handleSearch = (filters: SearchFilters) => {
    fetchSales(filters);
  };

  return (
    <PageLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-600">
              매출 관리
            </h1>
            <p className="text-gray-600 mt-1">제품 판매 내역을 관리합니다</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-6 py-3 rounded-xl border-2 border-emerald-200">
              <p className="text-xs text-emerald-600 font-semibold">총 매출액</p>
              <p className="text-2xl font-black text-emerald-700">{totalRevenue.toLocaleString()}원</p>
            </div>
            <button
              onClick={handleAddSale}
              disabled={!isEditMode}
              className={`inline-flex items-center px-5 py-3 text-sm font-bold rounded-xl shadow-lg transition-all duration-200 transform ${
                isEditMode
                  ? 'text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-emerald-500/50 hover:scale-105 cursor-pointer'
                  : 'text-gray-400 bg-gray-200 cursor-not-allowed shadow-gray-300/50'
              }`}
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              매출 추가
            </button>
          </div>
        </div>

        <SearchFilter onSearch={handleSearch} />

        <EditableTable
          columns={columns(products, clients)}
          data={sales}
          onBatchEdit={handleBatchEdit}
          onDelete={handleDelete}
          isEditMode={isEditMode}
          onEditModeChange={setIsEditMode}
        />
      </div>
    </PageLayout>
  );
}
