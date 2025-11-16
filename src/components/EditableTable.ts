import { Column } from '../types/table';

export class EditableTable<T extends Record<string, any>> {
  private container: HTMLElement;
  private columns: Column<T>[];
  private data: T[];
  private onEdit?: (rowIndex: number, key: keyof T, value: any) => void;
  private onDelete?: (rowIndex: number) => void;

  constructor(
    container: HTMLElement,
    columns: Column<T>[],
    data: T[],
    options?: {
      onEdit?: (rowIndex: number, key: keyof T, value: any) => void;
      onDelete?: (rowIndex: number) => void;
    }
  ) {
    this.container = container;
    this.columns = columns;
    this.data = data;
    this.onEdit = options?.onEdit;
    this.onDelete = options?.onDelete;
  }

  render(): void {
    const tableHTML = `
      <div class="overflow-x-auto rounded-xl border border-sky-200 shadow-lg bg-white">
        <table class="min-w-full divide-y divide-sky-200">
          ${this.renderHeader()}
          ${this.renderBody()}
        </table>
      </div>
    `;
    this.container.innerHTML = tableHTML;
    this.attachEventListeners();
  }

  private renderHeader(): string {
    return `
      <thead class="bg-gradient-to-r from-sky-50 to-blue-50">
        <tr>
          ${this.columns.map(col => `
            <th class="px-6 py-4 text-left text-xs font-semibold text-sky-700 uppercase tracking-wider ${col.width || ''}">
              ${col.label}
            </th>
          `).join('')}
          <th class="px-6 py-4 text-right text-xs font-semibold text-sky-700 uppercase tracking-wider">
            Actions
          </th>
        </tr>
      </thead>
    `;
  }

  private renderBody(): string {
    return `
      <tbody class="bg-white divide-y divide-sky-100">
        ${this.data.map((row, rowIndex) => `
          <tr class="hover:bg-sky-50 transition-colors duration-150" data-row-index="${rowIndex}">
            ${this.columns.map(col => this.renderCell(row, col, rowIndex)).join('')}
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
              <button
                class="inline-flex items-center px-3 py-1.5 text-sm font-medium text-white bg-gradient-to-r from-red-400 to-red-500 hover:from-red-500 hover:to-red-600 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md delete-btn"
                data-row-index="${rowIndex}"
              >
                <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Delete
              </button>
            </td>
          </tr>
        `).join('')}
      </tbody>
    `;
  }

  private renderCell(row: T, col: Column<T>, rowIndex: number): string {
    const value = row[col.key];

    if (col.editable) {
      return `
        <td class="px-6 py-4 whitespace-nowrap text-sm">
          <input
            type="text"
            value="${value}"
            data-row-index="${rowIndex}"
            data-key="${String(col.key)}"
            class="editable-input w-full px-3 py-2 border border-sky-200 rounded-lg focus:ring-2 focus:ring-sky-400 focus:border-sky-400 transition-all duration-200 bg-white hover:border-sky-300"
          />
        </td>
      `;
    }

    return `
      <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
        ${col.render ? col.render(value, row) : value}
      </td>
    `;
  }

  private attachEventListeners(): void {
    // 편집 이벤트 리스너
    const editableInputs = this.container.querySelectorAll<HTMLInputElement>('.editable-input');
    editableInputs.forEach(input => {
      input.addEventListener('blur', (e) => {
        const target = e.target as HTMLInputElement;
        const rowIndex = parseInt(target.dataset.rowIndex || '0');
        const key = target.dataset.key as keyof T;
        const value = target.value;

        if (this.onEdit) {
          this.onEdit(rowIndex, key, value);
        }

        // 데이터 업데이트
        this.data[rowIndex][key] = value as T[keyof T];
      });

      // Enter 키로 편집 완료
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          (e.target as HTMLInputElement).blur();
        }
      });

      // 포커스 시 전체 선택
      input.addEventListener('focus', (e) => {
        (e.target as HTMLInputElement).select();
      });
    });

    // 삭제 버튼 이벤트 리스너
    const deleteButtons = this.container.querySelectorAll<HTMLButtonElement>('.delete-btn');
    deleteButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLButtonElement;
        const rowIndex = parseInt(target.dataset.rowIndex || '0');

        if (confirm('정말로 이 항목을 삭제하시겠습니까?')) {
          if (this.onDelete) {
            this.onDelete(rowIndex);
          }

          // 데이터에서 제거
          this.data.splice(rowIndex, 1);
          this.render();
        }
      });
    });
  }

  updateData(data: T[]): void {
    this.data = data;
    this.render();
  }

  getData(): T[] {
    return this.data;
  }

  addRow(row: T): void {
    this.data.push(row);
    this.render();
  }
}
