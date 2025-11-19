'use client';

import { useState, useEffect } from 'react';
import { PageLayout } from '@/components/PageLayout';
import { EditableTable } from '@/components/EditableTable';
import { Spinner } from '@/components/Spinner';
import type { Column } from '@/types/table';
import axios from '@/lib/axios';
import { Brand } from '@/types/enum';

interface Product {
  _id?: string;
  name: string;
  brand: string;
  stock: number;
  purchasePrice: number;
  salePrice: number;
}

const columns: Column<Product>[] = [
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
    render: (value) => {
      // value는 "cm" 같은 영문 코드, 이를 한글로 변환
      const brandLabel = Object.keys(Brand).find(key => Brand[key as keyof typeof Brand] === value) || value;
      return `<span class="font-semibold text-gray-800">${brandLabel}</span>`;
    },
  },
  {
    key: 'stock',
    label: '재고',
    editable: true,
    render: (value) =>
      `<span class="font-bold ${Number(value) < 10 ? 'text-red-600' : 'text-green-600'}">${value}개</span>`,
  },
  {
    key: 'purchasePrice',
    label: '매입가격',
    editable: true,
    render: (value) => `<span class="font-semibold text-blue-600">${Number(value).toLocaleString()}원</span>`,
  },
  {
    key: 'salePrice',
    label: '판매가격',
    editable: true,
    render: (value) => `<span class="font-semibold text-emerald-600">${Number(value).toLocaleString()}원</span>`,
  },
];

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);

  const fetchProducts = async () => {
    try {
      const { data } = await axios.get('/inventory');
      setProducts(data);
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleBatchEdit = async (changes: Array<{ id: string; updates: Partial<Product> }>) => {
    try {
      // 배열로 변환하여 한 번에 전송
      const items = changes.map((change) => {
        const product = products.find((p) => (p._id || `temp-${products.indexOf(p)}`) === change.id);
        if (!product) return null;
        return { ...product, ...change.updates };
      }).filter(Boolean);

      if (items.length > 0) {
        await axios.put('/inventory', items);
      }

      await fetchProducts();
    } catch (error) {
      console.error('Failed to update products:', error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`/inventory?id=${id}`);

      await fetchProducts();
    } catch (error) {
      console.error('Failed to delete product:', error);
    }
  };

  const handleAddProduct = () => {
    if (!isEditMode) {
      alert('편집 모드를 먼저 활성화해주세요.');
      return;
    }

    const newProduct: Product = {
      name: '',
      brand: 'cm',
      stock: 0,
      purchasePrice: 0,
      salePrice: 0,
    };

    setProducts([newProduct, ...products]);
  };

  if (loading) {
    return (
      <PageLayout>
        <Spinner />
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
              재고 관리
            </h1>
            <p className="text-gray-600 mt-1">제품 재고를 확인하고 관리합니다</p>
          </div>
          <button
            onClick={handleAddProduct}
            disabled={!isEditMode}
            className={`inline-flex items-center px-5 py-3 text-sm font-bold rounded-xl shadow-lg transition-all duration-200 transform ${
              isEditMode
                ? 'text-white bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 shadow-indigo-500/50 hover:scale-105 cursor-pointer'
                : 'text-gray-400 bg-gray-200 cursor-not-allowed shadow-gray-300/50'
            }`}
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            제품 추가
          </button>
        </div>

        <EditableTable
          columns={columns}
          data={products}
          onBatchEdit={handleBatchEdit}
          onDelete={handleDelete}
          isEditMode={isEditMode}
          onEditModeChange={setIsEditMode}
        />
      </div>
    </PageLayout>
  );
}
