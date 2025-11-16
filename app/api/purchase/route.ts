import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongodb";
import { Purchase } from "@/models/Purchase";

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const name = searchParams.get("name");
    const brand = searchParams.get("brand");

    // 필터 조건 구성
    const filter: any = {};

    if (startDate && endDate) {
      filter.purchaseDate = { $gte: startDate, $lte: endDate };
    } else if (startDate) {
      filter.purchaseDate = { $gte: startDate };
    } else if (endDate) {
      filter.purchaseDate = { $lte: endDate };
    }

    if (name) {
      filter.name = { $regex: name, $options: "i" }; // 대소문자 구분 없이 검색
    }

    if (brand) {
      filter.brand = brand;
    }

    const purchases = await Purchase.find(filter).sort({ purchaseDate: -1 });
    return NextResponse.json(purchases);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch purchases" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const purchase = await Purchase.create(body);
    return NextResponse.json(purchase, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create purchase" }, { status: 500 });
  }
}

// TODO : 매입이 추가되면 재고관리도 알아서 올라가게 설정.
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
            const updated = await Purchase.findByIdAndUpdate(_id, updateData, { new: true });
            results.updated.push(updated);
          } else {
            // 생성
            const created = await Purchase.create(item);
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
      const purchase = await Purchase.findByIdAndUpdate(_id, updateData, { new: true });
      return NextResponse.json(purchase);
    }
  } catch (error) {
    return NextResponse.json({ error: "Failed to update purchase" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    await Purchase.findByIdAndDelete(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete purchase" }, { status: 500 });
  }
}
