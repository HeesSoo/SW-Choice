import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongodb';
import { Sale } from '@/models/Sale';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const name = searchParams.get('name');
    const brand = searchParams.get('brand');

    // 필터 조건 구성
    const filter: any = {};

    if (startDate && endDate) {
      filter.saleDate = { $gte: startDate, $lte: endDate };
    } else if (startDate) {
      filter.saleDate = { $gte: startDate };
    } else if (endDate) {
      filter.saleDate = { $lte: endDate };
    }

    if (name) {
      filter.name = { $regex: name, $options: 'i' }; // 대소문자 구분 없이 검색
    }

    if (brand) {
      filter.brand = brand;
    }

    const sales = await Sale.find(filter).sort({ saleDate: -1 });
    return NextResponse.json(sales);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch sales' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const sale = await Sale.create(body);
    return NextResponse.json(sale, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create sale' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();

    // 배열인지 확인
    if (Array.isArray(body)) {
      const results = {
        created: [] as any[],
        updated: [] as any[],
        errors: [] as any[],
      };

      for (const item of body) {
        try {
          if (item._id) {
            // 업데이트
            const { _id, ...updateData } = item;
            const updated = await Sale.findByIdAndUpdate(_id, updateData, { new: true });
            results.updated.push(updated);
          } else {
            // 생성
            const created = await Sale.create(item);
            results.created.push(created);
          }
        } catch (error: any) {
          results.errors.push({ item, error: error.message });
        }
      }

      return NextResponse.json(results);
    } else {
      // 단일 항목 처리
      const { _id, ...updateData } = body;
      const sale = await Sale.findByIdAndUpdate(_id, updateData, { new: true });
      return NextResponse.json(sale);
    }
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update sale' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    await Sale.findByIdAndDelete(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete sale' }, { status: 500 });
  }
}
