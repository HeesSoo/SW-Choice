import { useState } from 'react';
import { Column } from '../types/table';

interface EditableTableProps<T> {
  columns: Column<T>[];
  initialData: T[];
  onEdit?: (rowIndex: number, key: keyof T, value: any) => void;
  onDelete?: (rowIndex: number) => void;
}

export function EditableTable<T extends Record<string, any>>({
  columns,
  initialData,
  onEdit,
  onDelete,
}: EditableTableProps<T>) {
  const [data, setData] = useState<T[]>(initialData);
  const [editingCell, setEditingCell] = useState<{
    rowIndex: number;
    key: keyof T;
  } | null>(null);

  const handleEdit = (rowIndex: number, key: keyof T, value: any) => {
    const newData = [...data];
    newData[rowIndex][key] = value;
    setData(newData);

    if (onEdit) {
      onEdit(rowIndex, key, value);
    }

    setEditingCell(null);
  };

  const handleDelete = (rowIndex: number) => {
    if (confirm('정말로 이 항목을 삭제하시겠습니까?')) {
      const newData = data.filter((_, index) => index !== rowIndex);
      setData(newData);

      if (onDelete) {
        onDelete(rowIndex);
      }
    }
  };

  const addRow = (row: T) => {
    setData([...data, row]);
  };

  const getData = () => data;

  // Expose methods to parent component
  (EditableTable as any).addRow = addRow;
  (EditableTable as any).getData = getData;

  return (
    <div className="overflow-x-auto rounded-xl border border-sky-200 shadow-lg bg-white">
      <table className="min-w-full divide-y divide-sky-200">
        <thead className="bg-gradient-to-r from-sky-50 to-blue-50">
          <tr>
            {columns.map((col) => (
              <th
                key={String(col.key)}
                className={`px-6 py-4 text-left text-xs font-semibold text-sky-700 uppercase tracking-wider ${
                  col.width || ''
                }`}
              >
                {col.label}
              </th>
            ))}
            <th className="px-6 py-4 text-right text-xs font-semibold text-sky-700 uppercase tracking-wider">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-sky-100">
          {data.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="hover:bg-sky-50 transition-colors duration-150"
            >
              {columns.map((col) => (
                <td
                  key={String(col.key)}
                  className="px-6 py-4 whitespace-nowrap text-sm"
                >
                  {col.editable ? (
                    editingCell?.rowIndex === rowIndex &&
                    editingCell?.key === col.key ? (
                      <input
                        type="text"
                        defaultValue={String(row[col.key])}
                        autoFocus
                        onBlur={(e) =>
                          handleEdit(rowIndex, col.key, e.target.value)
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleEdit(
                              rowIndex,
                              col.key,
                              (e.target as HTMLInputElement).value
                            );
                          }
                        }}
                        onFocus={(e) => e.target.select()}
                        className="w-full px-3 py-2 border border-sky-200 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-400 transition-all duration-200 bg-white hover:border-sky-300"
                      />
                    ) : (
                      <div
                        onClick={() =>
                          setEditingCell({ rowIndex, key: col.key })
                        }
                        className="cursor-pointer hover:bg-sky-100 px-3 py-2 rounded transition-colors"
                      >
                        {col.render
                          ? col.render(row[col.key], row)
                          : row[col.key]}
                      </div>
                    )
                  ) : (
                    <div
                      className="text-gray-700"
                      dangerouslySetInnerHTML={{
                        __html: col.render
                          ? col.render(row[col.key], row)
                          : row[col.key],
                      }}
                    />
                  )}
                </td>
              ))}
              <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                <button
                  onClick={() => handleDelete(rowIndex)}
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-white bg-gradient-to-r from-red-400 to-red-500 hover:from-red-500 hover:to-red-600 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  <svg
                    className="w-4 h-4 mr-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
