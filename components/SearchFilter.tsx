'use client';

import { useState, useEffect } from 'react';
import { Brand } from '@/types/enum';
import { DatePicker } from './DatePicker';
import { Select } from './Select';

interface SearchFilterProps {
  onSearch: (filters: SearchFilters) => void;
}

export interface SearchFilters {
  startDate?: string;
  endDate?: string;
  name?: string;
  brand?: string;
}

export function SearchFilter({ onSearch }: SearchFilterProps) {
  // 기본값: 오늘부터 1달 전
  const getDefaultDates = () => {
    const today = new Date();
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(today.getMonth() - 1);

    return {
      start: oneMonthAgo.toISOString().split('T')[0],
      end: today.toISOString().split('T')[0],
    };
  };

  const defaultDates = getDefaultDates();
  const [startDate, setStartDate] = useState(defaultDates.start);
  const [endDate, setEndDate] = useState(defaultDates.end);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');

  // 초기 로드 시 한 번만 검색
  useEffect(() => {
    handleSearch();
  }, []);

  const handleSearch = () => {
    const filters: SearchFilters = {};

    // 날짜 검증: startDate가 endDate보다 크면 endDate를 startDate로 설정
    let validStartDate = startDate;
    let validEndDate = endDate;

    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      validEndDate = startDate;
      setEndDate(startDate);
    }

    if (validStartDate) filters.startDate = validStartDate;
    if (validEndDate) filters.endDate = validEndDate;
    if (name) filters.name = name;
    if (brand) filters.brand = brand;

    onSearch(filters);
  };

  const handleBrandChange = (value: any) => {
    setBrand(value);
  };

  const handleReset = () => {
    const defaults = getDefaultDates();
    setStartDate(defaults.start);
    setEndDate(defaults.end);
    setName('');
    setBrand('');
  };

  return (
    <div className="bg-gradient-to-r from-slate-50 to-gray-50 p-6 rounded-xl border-2 border-gray-200 shadow-md">
      <div className="flex items-center gap-2 mb-4">
        <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <h3 className="text-lg font-bold text-gray-800">검색 필터</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 시작 날짜 */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">시작 날짜</label>
          <DatePicker value={startDate} onChange={setStartDate} />
        </div>

        {/* 종료 날짜 */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">종료 날짜</label>
          <DatePicker value={endDate} onChange={setEndDate} />
        </div>

        {/* 제품명 */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">제품명</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="제품명 검색..."
            className="w-full px-4 py-2.5 text-sm font-medium border-2 border-gray-300 rounded-xl focus:ring-4 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all duration-200 outline-none"
          />
        </div>

        {/* 브랜드 */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">브랜드</label>
          <Select
            value={brand}
            onChange={(value) => setBrand(value)}
            options={[
              { label: '전체', value: '' },
              ...Object.entries(Brand).map(([label, value]) => ({ label, value })),
            ]}
          />
        </div>
      </div>

      {/* 버튼 */}
      <div className="flex gap-3 mt-5">
        <button
          onClick={handleSearch}
          className="inline-flex items-center px-6 py-3 text-sm font-bold text-white bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 rounded-xl shadow-lg shadow-indigo-500/50 transition-all duration-200 transform hover:scale-105"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          검색
        </button>
        <button
          onClick={handleReset}
          className="inline-flex items-center px-6 py-3 text-sm font-bold text-gray-700 bg-white hover:bg-gray-100 rounded-xl border-2 border-gray-300 transition-all duration-200 transform hover:scale-105"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          초기화
        </button>
      </div>
    </div>
  );
}
