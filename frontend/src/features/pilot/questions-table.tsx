// 基于上游 tasks-table.tsx 的表格、工具栏和分页。
import { useState } from 'react'
import {
  type ColumnDef,
  type Row,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DataTableColumnHeader,
  DataTablePagination,
  DataTableToolbar,
} from '@/components/data-table'
import { apiBase } from './api'
import type { QuestionRow } from './questions'
import { categories } from './questions'

export function QuestionsTable({
  data,
  onEdit,
  onToggle,
  busy,
}: {
  data: QuestionRow[]
  onEdit: (row: QuestionRow) => void
  onToggle: (row: QuestionRow) => void
  busy: boolean
}) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [globalFilter, setGlobalFilter] = useState('')
  const filter = (row: Row<QuestionRow>, id: string, value: string[]) =>
    value.includes(row.getValue(id))
  const columns: ColumnDef<QuestionRow>[] = [
    {
      accessorKey: 'id',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='题目 ID' />
      ),
    },
    {
      accessorKey: 'content',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='题目' />
      ),
      cell: ({ row }) => row.original.title || row.original.content,
    },
    {
      id: 'role',
      accessorFn: (row) => row.role_id,
      header: '岗位',
      cell: ({ row }) =>
        row.original.role_id === 'cpp' ? 'C++ 后端' : 'Web 前端',
      filterFn: filter,
    },
    {
      id: 'category',
      accessorFn: (row) => row.category,
      header: '题型',
      cell: ({ row }) => categories[row.original.category],
      filterFn: filter,
    },
    {
      id: 'difficulty',
      accessorFn: (row) => row.difficulty,
      header: '难度',
      filterFn: filter,
    },
    {
      id: 'status',
      accessorFn: (row) => (row.active ? '启用' : '停用'),
      header: '状态',
      filterFn: filter,
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <div className='flex'>
          <Button
            variant='ghost'
            size='sm'
            onClick={() => onEdit(row.original)}
          >
            查看 / 编辑
          </Button>
          <Button asChild variant='ghost' size='sm'>
            <a
              href={`${apiBase}/api/v1/questions/${encodeURIComponent(row.original.id)}/markdown`}
              download
            >
              导出
            </a>
          </Button>
          <Button
            variant='ghost'
            size='sm'
            disabled={busy}
            onClick={() => onToggle(row.original)}
          >
            {row.original.active ? '停用' : '启用'}
          </Button>
        </div>
      ),
    },
  ]
  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnVisibility, globalFilter },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: (row, _id, value) =>
      `${row.original.id} ${row.original.title || ''} ${row.original.content} ${row.original.points} ${row.original.source}`
        .toLowerCase()
        .includes(String(value).toLowerCase()),
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  })
  return (
    <div
      className={cn(
        'max-sm:has-[div[role="toolbar"]]:mb-16',
        'flex flex-1 flex-col gap-4'
      )}
    >
      <DataTableToolbar
        table={table}
        searchPlaceholder='搜索题干或标签'
        filters={[
          {
            columnId: 'role',
            title: '岗位',
            options: [
              { label: 'C++ 后端', value: 'cpp' },
              { label: 'Web 前端', value: 'web' },
            ],
          },
          {
            columnId: 'category',
            title: '题型',
            options: Object.entries(categories).map(([value, label]) => ({
              label,
              value,
            })),
          },
          {
            columnId: 'difficulty',
            title: '难度',
            options: [...new Set(data.map((row) => row.difficulty))].map(
              (value) => ({ label: value, value })
            ),
          },
          {
            columnId: 'status',
            title: '状态',
            options: ['启用', '停用'].map((value) => ({ label: value, value })),
          },
        ]}
      />
      <div className='overflow-hidden rounded-md border'>
        <Table className='min-w-xl'>
          <TableHeader>
            {table.getHeaderGroups().map((g) => (
              <TableRow key={g.id}>
                {g.headers.map((h) => (
                  <TableHead key={h.id} colSpan={h.colSpan}>
                    {h.isPlaceholder
                      ? null
                      : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className='h-24 text-center'
                >
                  暂无题目。
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} className='mt-auto' />
    </div>
  )
}
