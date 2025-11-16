import { useRef, useState } from 'react';
import { EditableTable } from './components/EditableTable';
import { Column } from './types/table';

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
}

const columns: Column<User>[] = [
  {
    key: 'id',
    label: 'ID',
    width: 'w-20',
    render: (value) => `<span class="font-semibold text-sky-600">#${value}</span>`,
  },
  {
    key: 'name',
    label: 'Name',
    editable: true,
  },
  {
    key: 'email',
    label: 'Email',
    editable: true,
  },
  {
    key: 'role',
    label: 'Role',
    editable: true,
  },
  {
    key: 'status',
    label: 'Status',
    render: (value) => {
      const colors: Record<string, string> = {
        active:
          'bg-gradient-to-r from-sky-100 to-blue-100 text-sky-700 border-sky-200',
        inactive:
          'bg-gradient-to-r from-gray-100 to-slate-100 text-gray-700 border-gray-200',
        pending:
          'bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-700 border-amber-200',
      };
      return `<span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
        colors[value] || 'bg-gray-100 text-gray-800'
      }">${value}</span>`;
    },
  },
];

const initialUsers: User[] = [
  { id: 1, name: 'John Doe', email: 'john@example.com', role: 'Admin', status: 'active' },
  { id: 2, name: 'Jane Smith', email: 'jane@example.com', role: 'Manager', status: 'active' },
  { id: 3, name: 'Bob Johnson', email: 'bob@example.com', role: 'User', status: 'inactive' },
  { id: 4, name: 'Alice Williams', email: 'alice@example.com', role: 'User', status: 'active' },
  { id: 5, name: 'Charlie Brown', email: 'charlie@example.com', role: 'Developer', status: 'pending' },
];

function App() {
  const [users, setUsers] = useState<User[]>(initialUsers);
  const tableRef = useRef<any>(null);

  const handleEdit = (rowIndex: number, key: keyof User, value: any) => {
    console.log(`✏️ Row ${rowIndex}: ${String(key)} changed to ${value}`);
    // 여기서 서버에 업데이트 요청을 보낼 수 있습니다
  };

  const handleDelete = (rowIndex: number) => {
    console.log(`🗑️ Row ${rowIndex} deleted`);
    // 여기서 서버에 삭제 요청을 보낼 수 있습니다
  };

  const handleAddUser = () => {
    const newUser: User = {
      id: users.length + 1,
      name: 'New User',
      email: 'newuser@example.com',
      role: 'User',
      status: 'pending',
    };
    setUsers([...users, newUser]);
    console.log('➕ New user added');
  };

  const handleExport = () => {
    console.log('📊 Current table data:', users);

    // JSON으로 다운로드
    const dataStr = JSON.stringify(users, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'users.json';
    link.click();
    URL.revokeObjectURL(url);

    alert('데이터가 다운로드되었습니다!');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-sky-600 to-blue-600 mb-2">
            User Management System
          </h1>
          <p className="text-gray-600">
            편집 가능한 테이블 - 셀을 클릭하여 수정할 수 있습니다
          </p>
        </div>

        <div className="mb-6 flex gap-3">
          <button
            onClick={handleAddUser}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-sky-500 to-blue-500 hover:from-sky-600 hover:to-blue-600 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg"
          >
            <svg
              className="w-5 h-5 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 6v6m0 0v6m0-6h6m-6 0H6"
              />
            </svg>
            Add User
          </button>

          <button
            onClick={handleExport}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-sky-700 bg-white hover:bg-sky-50 border border-sky-300 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md"
          >
            <svg
              className="w-5 h-5 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            Export Data
          </button>
        </div>

        <EditableTable
          ref={tableRef}
          columns={columns}
          initialData={users}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

        <div className="mt-6 p-4 bg-white rounded-lg border border-sky-200 shadow-sm">
          <h3 className="text-sm font-semibold text-sky-700 mb-2">
            사용 방법:
          </h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>
              • <span className="font-medium">편집:</span> Name, Email, Role 셀을
              클릭하여 수정할 수 있습니다
            </li>
            <li>
              • <span className="font-medium">저장:</span> Enter 키를 누르거나 다른
              곳을 클릭하면 자동 저장됩니다
            </li>
            <li>
              • <span className="font-medium">삭제:</span> Delete 버튼을 클릭하여
              행을 삭제할 수 있습니다
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default App;
