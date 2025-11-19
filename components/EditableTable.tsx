'use client';

import { useState } from 'react';
import type { Column } from '@/types/table';
import { Select } from './Select';
import { DatePicker } from './DatePicker';

interface EditableTableProps<T extends Record<string, any>> {
  columns: Column<T>[];
  data: T[];
  onBatchEdit?: (changes: Array<{ id: string; updates: Partial<T> }>) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  isEditMode?: boolean;
  onEditModeChange?: (isEditMode: boolean) => void;
}

export function EditableTable<T extends Record<string, any> & { _id?: string }>({
  columns,
  data,
  onBatchEdit,
  onDelete,
  isEditMode: externalIsEditMode,
  onEditModeChange,
}: EditableTableProps<T>) {
  const [internalIsEditMode, setInternalIsEditMode] = useState(false);
  const [editedData, setEditedData] = useState<Map<string, Partial<T>>>(new Map());
  const [directInputMode, setDirectInputMode] = useState<Map<string, Set<string>>>(new Map());

  // 외부에서 제어하는 경우 외부 상태 사용, 아니면 내부 상태 사용
  const isEditMode = externalIsEditMode !== undefined ? externalIsEditMode : internalIsEditMode;
  const setIsEditMode = onEditModeChange || setInternalIsEditMode;

  // _id가 없는 행을 위한 임시 ID 생성
  const getRowId = (row: T, index: number) => {
    return row._id || `temp-${index}`;
  };

  const handleCellChange = (id: string, key: keyof T, value: any) => {
    setEditedData((prev) => {
      const newMap = new Map(prev);
      const existing = newMap.get(id) || {};
      newMap.set(id, { ...existing, [key]: value });
      return newMap;
    });
  };

  const toggleDirectInput = (rowId: string, fieldKey: string, enabled: boolean) => {
    setDirectInputMode((prev) => {
      const newMap = new Map(prev);
      const rowFields = newMap.get(rowId) || new Set<string>();
      if (enabled) {
        rowFields.add(fieldKey);
      } else {
        rowFields.delete(fieldKey);
      }
      newMap.set(rowId, rowFields);
      return newMap;
    });
  };

  const isDirectInputEnabled = (rowId: string, fieldKey: string): boolean => {
    return directInputMode.get(rowId)?.has(fieldKey) || false;
  };

  const handleSaveChanges = async () => {
    if (editedData.size === 0) {
      setIsEditMode(false);
      setDirectInputMode(new Map());
      return;
    }

    const changes = Array.from(editedData.entries()).map(([id, updates]) => ({
      id,
      updates,
    }));

    if (onBatchEdit) {
      await onBatchEdit(changes);
    }

    setEditedData(new Map());
    setDirectInputMode(new Map());
    setIsEditMode(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm('정말로 이 항목을 삭제하시겠습니까?')) {
      if (onDelete) {
        await onDelete(id);
      }
    }
  };

  const renderCell = (row: T, col: Column<T>, rowId: string) => {
    const originalValue = row[col.key];
    const editedValue = editedData.get(rowId)?.[col.key];
    const currentValue = editedValue !== undefined ? editedValue : originalValue;
    const hasChanged = editedValue !== undefined && editedValue !== originalValue;
    const isNewRow = !row._id;

    // editable이 함수인 경우 row를 전달하여 평가
    const isEditable = typeof col.editable === 'function' ? col.editable(row) : col.editable;

    if (isEditable && isEditMode) {
      if (col.inputType === 'select' && col.options) {
        const fieldKey = String(col.key);
        const isInDirectMode = isDirectInputEnabled(rowId, fieldKey);

        return (
          <td
            key={String(col.key)}
            className="px-6 py-4 whitespace-nowrap"
            style={col.width ? { minWidth: col.width } : undefined}
          >
            <div className="space-y-2">
              <Select
                value={isInDirectMode ? '__direct__' : String(currentValue)}
                onChange={(value) => {
                  if (value === '__direct__') {
                    toggleDirectInput(rowId, fieldKey, true);
                    handleCellChange(rowId, col.key, '');
                  } else {
                    toggleDirectInput(rowId, fieldKey, false);
                    handleCellChange(rowId, col.key, value);
                  }
                }}
                options={col.options}
                isNewRow={isNewRow}
                hasChanged={hasChanged}
              />
              {isInDirectMode && (
                <input
                  type="text"
                  value={String(currentValue || '')}
                  onChange={(e) => handleCellChange(rowId, col.key, e.target.value)}
                  onFocus={(e) => e.target.select()}
                  placeholder="직접 입력..."
                  className={`w-full px-4 py-2.5 text-sm font-medium border-2 rounded-xl focus:ring-4 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all duration-200 outline-none shadow-sm ${
                    isNewRow
                      ? 'border-emerald-400 bg-gradient-to-r from-emerald-50 to-green-50'
                      : hasChanged
                        ? 'border-amber-400 bg-gradient-to-r from-amber-50 to-yellow-50'
                        : 'border-indigo-200 bg-gradient-to-r from-white to-indigo-50 hover:border-indigo-300'
                  }`}
                />
              )}
            </div>
          </td>
        );
      }

      if (col.inputType === 'date') {
        return (
          <td
            key={String(col.key)}
            className="px-6 py-4 whitespace-nowrap"
            style={col.width ? { minWidth: col.width } : undefined}
          >
            <DatePicker
              value={String(currentValue)}
              onChange={(value) => handleCellChange(rowId, col.key, value)}
              isNewRow={isNewRow}
              hasChanged={hasChanged}
            />
          </td>
        );
      }

      if (col.inputType === 'textarea') {
        return (
          <td
            key={String(col.key)}
            className="px-6 py-4"
            style={{ minWidth: col.width || '200px' }}
          >
            <textarea
              value={String(currentValue || '')}
              onChange={(e) => handleCellChange(rowId, col.key, e.target.value)}
              onFocus={(e) => e.target.select()}
              rows={3}
              className={`w-full px-4 py-2.5 text-sm font-medium border-2 rounded-xl focus:ring-4 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all duration-200 outline-none shadow-sm resize-y ${
                isNewRow
                  ? 'border-emerald-400 bg-gradient-to-r from-emerald-50 to-green-50'
                  : hasChanged
                    ? 'border-amber-400 bg-gradient-to-r from-amber-50 to-yellow-50'
                    : 'border-indigo-200 bg-gradient-to-r from-white to-indigo-50 hover:border-indigo-300'
              }`}
            />
          </td>
        );
      }

      return (
        <td
          key={String(col.key)}
          className="px-6 py-4 whitespace-nowrap"
          style={col.width ? { minWidth: col.width } : undefined}
        >
          <input
            type="text"
            value={String(currentValue)}
            onChange={(e) => handleCellChange(rowId, col.key, e.target.value)}
            onFocus={(e) => e.target.select()}
            className={`w-full px-4 py-2.5 text-sm font-medium border-2 rounded-xl focus:ring-4 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all duration-200 outline-none shadow-sm ${
              isNewRow
                ? 'border-emerald-400 bg-gradient-to-r from-emerald-50 to-green-50'
                : hasChanged
                  ? 'border-amber-400 bg-gradient-to-r from-amber-50 to-yellow-50'
                  : 'border-indigo-200 bg-gradient-to-r from-white to-indigo-50 hover:border-indigo-300'
            }`}
          />
        </td>
      );
    }

    return (
      <td
        key={String(col.key)}
        className={col.inputType === 'textarea' ? "px-6 py-4" : "px-6 py-4 whitespace-nowrap"}
        style={col.width ? { minWidth: col.width } : undefined}
      >
        {col.render ? (
          <div dangerouslySetInnerHTML={{ __html: col.render(currentValue, row) }} />
        ) : col.inputType === 'textarea' ? (
          <div className="text-sm font-medium text-gray-800 whitespace-pre-wrap max-w-xs break-words">
            {String(currentValue || '')}
          </div>
        ) : (
          <span className="text-sm font-semibold text-gray-800">{String(currentValue)}</span>
        )}
      </td>
    );
  };

  return (
    <div className="space-y-5">
      {/* 편집 모드 토글 버튼 */}
      <div className="flex justify-between items-center bg-gradient-to-r from-slate-50 to-gray-50 p-4 rounded-xl border border-gray-200">
        <button
          onClick={isEditMode ? handleSaveChanges : () => setIsEditMode(true)}
          className={`inline-flex items-center px-5 py-3 text-sm font-bold rounded-xl transition-all duration-300 transform hover:scale-105 ${
            isEditMode
              ? 'bg-gradient-to-br from-emerald-500 via-green-500 to-teal-500 hover:from-emerald-600 hover:via-green-600 hover:to-teal-600 text-white shadow-lg shadow-emerald-500/50'
              : 'bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 hover:from-blue-600 hover:via-indigo-600 hover:to-purple-700 text-white shadow-lg shadow-blue-500/50'
          }`}
        >
          {isEditMode ? (
            <>
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
              저장 ({editedData.size}개 변경)
            </>
          ) : (
            <>
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                />
              </svg>
              편집 모드
            </>
          )}
        </button>
        {isEditMode && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-lg border border-amber-200">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
              </span>
              <span className="text-sm text-amber-700 font-semibold">편집 모드 활성화됨</span>
            </div>
            <button
              onClick={() => {
                setEditedData(new Map());
                setIsEditMode(false);
              }}
              className="inline-flex items-center px-4 py-2 text-sm font-bold text-gray-700 bg-white hover:bg-gray-100 rounded-lg border-2 border-gray-300 transition-all duration-200"
            >
              취소
            </button>
          </div>
        )}
      </div>

      {/* 테이블 */}
      <div className="relative overflow-hidden rounded-2xl border border-gray-200 shadow-2xl bg-white">
        {/* 상단 그라데이션 효과 */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500"></div>

        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="bg-gradient-to-r from-slate-800 via-slate-700 to-slate-800">
                {columns.map((col) => (
                  <th
                    key={String(col.key)}
                    className={`px-6 py-4 text-left text-xs font-black text-white uppercase tracking-wider ${col.width || ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-1 h-4 bg-gradient-to-b from-blue-400 to-purple-500 rounded-full"></div>
                      {col.label}
                    </div>
                  </th>
                ))}
                <th className="px-6 py-4 text-right text-xs font-black text-white uppercase tracking-wider">
                  <div className="flex items-center justify-end gap-2">
                    Actions
                    <div className="w-1 h-4 bg-gradient-to-b from-red-400 to-pink-500 rounded-full"></div>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {data.map((row, rowIndex) => {
                const rowId = getRowId(row, rowIndex);
                const isNewRow = !row._id;
                return (
                  <tr
                    key={rowId}
                    className={`transition-all duration-200 ${
                      isNewRow
                        ? 'bg-gradient-to-r from-emerald-50 to-green-50 hover:from-emerald-100 hover:to-green-100'
                        : rowIndex % 2 === 0
                          ? 'bg-white hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50'
                          : 'bg-slate-50 hover:bg-gradient-to-r hover:from-purple-50 hover:to-pink-50'
                    } ${isEditMode ? 'hover:shadow-lg' : ''}`}
                  >
                    {columns.map((col) => renderCell(row, col, rowId))}
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      {isEditMode && row._id && (
                        <button
                          onClick={() => handleDelete(row._id!)}
                          className="inline-flex items-center px-4 py-2 text-sm font-bold text-white bg-gradient-to-r from-red-500 via-rose-500 to-pink-500 hover:from-red-600 hover:via-rose-600 hover:to-pink-600 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg transform hover:scale-105"
                        >
                          <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                          삭제
                        </button>
                      )}
                      {isEditMode && isNewRow && (
                        <span className="inline-flex items-center px-4 py-2 text-xs font-bold text-emerald-700 bg-emerald-100 rounded-lg border-2 border-emerald-300">
                          신규
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
