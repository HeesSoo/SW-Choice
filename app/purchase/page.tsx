'use client';

import { useState, useEffect } from 'react';
import { PageLayout } from '@/components/PageLayout';
import { EditableTable } from '@/components/EditableTable';
import { Spinner } from '@/components/Spinner';
import { SearchFilter, SearchFilters } from '@/components/SearchFilter';
import type { Column } from '@/types/table';
import axios from '@/lib/axios';
import { Brand } from '@/types/enum';

interface Purchase {
  _id?: string;
  purchaseDate: string;
  name: string;
  brand: string;
  quantity: number;
  unitPrice: number;
  createdAt?: string;
}

const columns: Column<Purchase>[] = [
  {
    key: 'purchaseDate',
    label: '매입 날짜',
    editable: true,
    inputType: 'date',
  },
  {
    key: 'name',
    label: '제품명',
    editable: true,
  },
  {
    key: 'brand',
    label: '브랜드',
    editable: true,
    inputType: 'select',
    options: Object.entries(Brand).map(([label, value]) => ({ label, value })),
  },
  {
    key: 'quantity',
    label: '수량',
    editable: true,
    render: (value) => `<span class="font-semibold">${value}개</span>`,
  },
  {
    key: 'unitPrice',
    label: '개당 가격',
    editable: true,
    render: (value) => `<span class="text-gray-700">${Number(value).toLocaleString()}원</span>`,
  },
];

export default function PurchasePage() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);

  const fetchPurchases = async (filters?: SearchFilters) => {
    try {
      let url = '/purchase';
      if (filters) {
        const params = new URLSearchParams();
        if (filters.startDate) params.append('startDate', filters.startDate);
        if (filters.endDate) params.append('endDate', filters.endDate);
        if (filters.name) params.append('name', filters.name);
        if (filters.brand) params.append('brand', filters.brand);
        if (params.toString()) url += `?${params.toString()}`;
      }
      const { data } = await axios.get(url);
      setPurchases(data);
    } catch (error) {
      console.error('Failed to fetch purchases:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, []);

  const handleBatchEdit = async (changes: Array<{ id: string; updates: Partial<Purchase> }>) => {
    try {
      // 배열로 변환하여 한 번에 전송
      const items = changes.map((change) => {
        const purchase = purchases.find((p) => (p._id || `temp-${purchases.indexOf(p)}`) === change.id);
        if (!purchase) return null;
        return { ...purchase, ...change.updates };
      }).filter(Boolean);

      if (items.length > 0) {
        await axios.put('/purchase', items);
      }

      await fetchPurchases();
    } catch (error) {
      console.error('Failed to update purchases:', error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`/purchase?id=${id}`);

      await fetchPurchases();
    } catch (error) {
      console.error('Failed to delete purchase:', error);
    }
  };

  const totalAmount = purchases.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0);

  const handleAddPurchase = () => {
    if (!isEditMode) {
      alert('편집 모드를 먼저 활성화해주세요.');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const newPurchase: Purchase = {
      purchaseDate: today,
      name: '',
      brand: 'cm',
      quantity: 0,
      unitPrice: 0,
    };

    setPurchases([...purchases, newPurchase]);
  };

  if (loading) {
    return (
      <PageLayout>
        <Spinner />
      </PageLayout>
    );
  }

  const handleSearch = (filters: SearchFilters) => {
    fetchPurchases(filters);
  };

  return (
    <PageLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-600">
              매입 관리
            </h1>
            <p className="text-gray-600 mt-1">제품 매입 내역을 관리합니다</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-gradient-to-r from-blue-50 to-cyan-50 px-6 py-3 rounded-xl border-2 border-blue-200">
              <p className="text-xs text-blue-600 font-semibold">총 매입액</p>
              <p className="text-2xl font-black text-blue-700">{totalAmount.toLocaleString()}원</p>
            </div>
            <button
              onClick={handleAddPurchase}
              disabled={!isEditMode}
              className={`inline-flex items-center px-5 py-3 text-sm font-bold rounded-xl shadow-lg transition-all duration-200 transform ${
                isEditMode
                  ? 'text-white bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 shadow-blue-500/50 hover:scale-105 cursor-pointer'
                  : 'text-gray-400 bg-gray-200 cursor-not-allowed shadow-gray-300/50'
              }`}
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              매입 추가
            </button>
          </div>
        </div>

        <SearchFilter onSearch={handleSearch} />

        <EditableTable
          columns={columns}
          data={purchases}
          onBatchEdit={handleBatchEdit}
          onDelete={handleDelete}
          isEditMode={isEditMode}
          onEditModeChange={setIsEditMode}
        />
      </div>
    </PageLayout>
  );
}
