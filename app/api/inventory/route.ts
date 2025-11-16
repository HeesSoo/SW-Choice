import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongodb";
import { Product } from "@/models/Product";

export async function GET() {
  try {
    await connectDB();
    const products = await Product.find({}).sort({ createdAt: -1 });
    console.log("Products >>>> ", products);
    return NextResponse.json(products);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const product = await Product.create(body);
    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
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
            const updated = await Product.findByIdAndUpdate(_id, updateData, { new: true, upsert: true });
            results.updated.push(updated);
          } else {
            // 생성
            const created = await Product.create(item);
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
      const product = await Product.findByIdAndUpdate(_id, updateData, { new: true, upsert: true });
      return NextResponse.json(product);
    }
  } catch (error) {
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    await Product.findByIdAndDelete(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
