// 이슈 #69 인수 테스트(QA): 매출 거래처 칸 한글 IME 조합 중 Enter. 기준: 이슈 #69 완료 조건 1·2 (원래 이슈 #67, REQ-18, S-10)
// 이 저장소에는 DOM 렌더 도구가 없어서, react 훅을 아주 작은 가짜로 바꿔 컴포넌트를 함수로 부르고
// 나온 <input>의 onChange·onKeyDown을 직접 부른다. 상태가 바뀌면 다시 불러(다시 그리기) 최신 핸들러를 쓴다.
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactElement, ReactNode } from "react";

const hooks = vi.hoisted(() => ({ slots: [] as unknown[], index: 0, dirty: false }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  const slot = <T,>(init: () => T): [number, T] => {
    const i = hooks.index++;
    if (!(i in hooks.slots)) hooks.slots[i] = init();
    return [i, hooks.slots[i] as T];
  };
  return {
    ...actual,
    useState: <T,>(initial: T | (() => T)) => {
      const [i, value] = slot(() => (typeof initial === "function" ? (initial as () => T)() : initial));
      const set = (next: T | ((prev: T) => T)) => {
        hooks.slots[i] = typeof next === "function" ? (next as (prev: T) => T)(hooks.slots[i] as T) : next;
        hooks.dirty = true;
      };
      return [value, set];
    },
    useRef: <T,>(initial: T) => slot(() => ({ current: initial }))[1],
    useMemo: <T,>(factory: () => T) => { hooks.index++; return factory(); },
    useId: () => slot(() => ":r0:")[1],
    useEffect: () => { hooks.index++; },
  };
});

import { PartnerCombobox } from "@/components/common/PartnerCombobox";
import type { PartnerDTO } from "@/types/domain";

const partners: PartnerDTO[] = [
  { id: "1".repeat(24), name: "한빛상사", phone: null, email: null, address: null },
  { id: "2".repeat(24), name: "한빛물산", phone: "031-2", email: null, address: null },
];

type InputProps = { value: string; onChange: (e: unknown) => void; onKeyDown: (e: unknown) => void; "aria-expanded"?: boolean };

const findInput = (node: ReactNode): ReactElement<InputProps> | null => {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) { for (const n of node) { const f = findInput(n); if (f) return f; } return null; }
  const el = node as ReactElement<InputProps & { role?: string; children?: ReactNode }>;
  if (el.type === "input" && el.props.role === "combobox") return el as ReactElement<InputProps>;
  return findInput(el.props?.children);
};

/** 부모처럼 value를 들고 onChange로 바꾸는 작은 하네스. */
const harness = (initial = "") => {
  hooks.slots = []; hooks.dirty = false;
  let value = initial;
  const changes: string[] = [];
  const onChange = (next: string) => { changes.push(next); value = next; };
  const render = () => {
    hooks.index = 0; hooks.dirty = false;
    const tree = (PartnerCombobox as (p: Parameters<typeof PartnerCombobox>[0]) => ReactNode)({ id: "sales-partyName", value, onChange, partners });
    const input = findInput(tree);
    if (!input) throw new Error("combobox input 없음");
    return input;
  };
  /** 글자 입력: onChange(target.value) 뒤 다시 그리기. */
  const type = (text: string) => { render().props.onChange({ target: { value: text } }); return render(); };
  /** 키 누르기: 이벤트 객체를 만들어 onKeyDown에 넘기고 다시 그리기. */
  const key = (k: string, extra: { isComposing?: boolean; keyCode?: number } = {}) => {
    const prevented = { value: false };
    const event = {
      key: k, keyCode: extra.keyCode ?? (k === "Enter" ? 13 : 0), which: extra.keyCode ?? (k === "Enter" ? 13 : 0),
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
      nativeEvent: { isComposing: extra.isComposing ?? false, keyCode: extra.keyCode ?? (k === "Enter" ? 13 : 0) },
      currentTarget: { value }, target: { value },
      preventDefault: () => { prevented.value = true; }, stopPropagation: () => {},
      isDefaultPrevented: () => prevented.value,
    };
    render().props.onKeyDown(event);
    return { input: render(), prevented: prevented.value };
  };
  return { render, type, key, changes, get value() { return value; } };
};

beforeEach(() => { hooks.slots = []; hooks.index = 0; });

describe("#69 매출 거래처 칸 한글 IME Enter (REQ-18, S-10)", () => {
  it("전제: 글자를 치면 목록이 열리고 '한빛'으로 걸러진다", () => {
    const h = harness();
    const input = h.type("한빛");
    expect(input.props["aria-expanded"]).toBe(true);
    expect(h.value).toBe("한빛");
  });

  it("1. 조합 중 Enter(nativeEvent.isComposing=true)는 입력값을 바꾸지 않는다", () => {
    const h = harness();
    h.type("한빛");
    const before = h.changes.length;
    const { input } = h.key("Enter", { isComposing: true });
    expect(h.changes.slice(before)).toEqual([]);
    expect(h.value).toBe("한빛");
    expect(input.props.value).toBe("한빛");
  });

  it("1. 조합 중 Enter(keyCode 229)는 입력값을 바꾸지 않는다", () => {
    const h = harness();
    h.type("한빛");
    const before = h.changes.length;
    const { input } = h.key("Enter", { keyCode: 229 });
    expect(h.changes.slice(before)).toEqual([]);
    expect(input.props.value).toBe("한빛");
  });

  it("1. 조합 확정 Enter 뒤에도 목록은 열려 있고, 다음 Enter(조합 끝남)로 강조된 거래처를 고른다", () => {
    const h = harness();
    h.type("한빛");
    const first = h.key("Enter", { isComposing: true }); // 조합 확정용 Enter(값 그대로)
    expect(first.input.props["aria-expanded"]).toBe(true);
    h.key("Enter");
    expect(h.value).toBe("한빛상사");
  });

  it("2. 조합이 끝난 Enter는 지금처럼 강조된 거래처를 고른다", () => {
    const h = harness();
    h.type("한빛");
    const { input, prevented } = h.key("Enter");
    expect(prevented).toBe(true);
    expect(h.value).toBe("한빛상사");
    expect(input.props.value).toBe("한빛상사");
    expect(input.props["aria-expanded"]).toBe(false);
  });

  it("2. ↓로 옮긴 뒤 조합 끝난 Enter는 강조된 두 번째 거래처를 고른다", () => {
    const h = harness();
    h.type("한빛");
    h.key("ArrowDown");
    h.key("Enter");
    expect(h.value).toBe("한빛물산");
  });
});
