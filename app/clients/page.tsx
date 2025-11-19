'use client';

import { useState, useEffect } from 'react';
import { PageLayout } from '@/components/PageLayout';
import { EditableTable } from '@/components/EditableTable';
import { Spinner } from '@/components/Spinner';
import type { Column } from '@/types/table';
import axios from '@/lib/axios';

interface Client {
  _id?: string;
  name: string;
  contact?: string;
  address?: string;
  memo?: string;
  createdAt?: string;
}

const columns: Column<Client>[] = [
  {
    key: 'name',
    label: '거래처명',
    editable: true,
  },
  {
    key: 'contact',
    label: '연락처',
    editable: true,
  },
  {
    key: 'address',
    label: '주소',
    editable: true,
  },
  {
    key: 'memo',
    label: '메모',
    editable: true,
  },
];

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchClients = async () => {
    try {
      const { data } = await axios.get('/clients');
      setClients(data);
    } catch (error) {
      console.error('Failed to fetch clients:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const handleBatchEdit = async (changes: Array<{ id: string; updates: Partial<Client> }>) => {
    try {
      // 배열로 변환하여 한 번에 전송
      const items = changes.map((change) => {
        const client = clients.find((c) => (c._id || `temp-${clients.indexOf(c)}`) === change.id);
        if (!client) return null;
        return { ...client, ...change.updates };
      }).filter(Boolean);

      if (items.length > 0) {
        await axios.put('/clients', items);
      }

      await fetchClients();
    } catch (error) {
      console.error('Failed to update clients:', error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`/clients?id=${id}`);
      await fetchClients();
    } catch (error) {
      console.error('Failed to delete client:', error);
    }
  };

  const handleAddClient = () => {
    if (!isEditMode) {
      alert('편집 모드를 먼저 활성화해주세요.');
      return;
    }

    const newClient: Client = {
      name: '',
      contact: '',
      address: '',
      memo: '',
    };

    setClients([...clients, newClient]);
  };

  if (loading) {
    return (
      <PageLayout>
        <Spinner />
      </PageLayout>
    );
  }

  // 검색 필터링
  const filteredClients = clients.filter((client) =>
    searchTerm === '' ||
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (client.contact && client.contact.includes(searchTerm)) ||
    (client.address && client.address.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <PageLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600">
              거래처 관리
            </h1>
            <p className="text-gray-600 mt-1">거래처 정보를 관리합니다</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex gap-4 bg-gradient-to-r from-purple-50 to-pink-50 px-6 py-3 rounded-xl border-2 border-purple-200">
              <span className="flex items-center text-xl text-purple-600 font-semibold">총 거래처</span>
              <span className="text-xl text-purple-600">|</span>
              <span className="text-2xl font-black text-purple-700">{clients.length}개</span>
            </div>
            <button
              onClick={handleAddClient}
              disabled={!isEditMode}
              className={`inline-flex items-center px-5 py-3 text-sm font-bold rounded-xl shadow-lg transition-all duration-200 transform ${
                isEditMode
                  ? 'text-white bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 shadow-purple-500/50 hover:scale-105 cursor-pointer'
                  : 'text-gray-400 bg-gray-200 cursor-not-allowed shadow-gray-300/50'
              }`}
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              거래처 추가
            </button>
          </div>
        </div>

        {/* 검색 필터 */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-gray-200">
          <div className="flex items-center gap-4">
            <label className="block text-sm font-semibold text-gray-700">검색</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="거래처명, 연락처, 주소로 검색..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="inline-flex items-center px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                초기화
              </button>
            )}
          </div>
        </div>

        <EditableTable
          columns={columns}
          data={filteredClients}
          onBatchEdit={handleBatchEdit}
          onDelete={handleDelete}
          isEditMode={isEditMode}
          onEditModeChange={setIsEditMode}
        />
      </div>
    </PageLayout>
  );
}
