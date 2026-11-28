// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { TestSession } from "../../types/test";
import { useSettingsStore } from "../../store/useSettingsStore";
import { CbtSolveScreen } from "./CbtSolveScreen";

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  HTMLElement.prototype.scrollTo = vi.fn();
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => useSettingsStore.setState(useSettingsStore.getInitialState()));
afterEach(() => {
  cleanup();
  useSettingsStore.setState(useSettingsStore.getInitialState());
});

const session: TestSession = {
  id: "online-attempt",
  title: "온라인 테스트",
  type: "5-choice",
  total_questions: 2,
  solved_questions: 0,
  score: 0,
  elapsed_time: 0,
  created_at: "2026-07-22T00:00:00Z",
  status: "in-progress",
  questions: [
    {
      id: "question-1",
      no: 1,
      question: "첫 번째 문제",
      choices: ["가", "나", "다", "라", "마"],
      answer: "2",
      explanation: "첫 번째 해설",
      my_answer: "",
      originalRow: {},
    },
    {
      id: "question-2",
      no: 2,
      question: "두 번째 문제",
      choices: ["가", "나", "다", "라", "마"],
      answer: "1",
      explanation: "두 번째 해설",
      my_answer: "",
      originalRow: {},
    },
  ],
};

describe("CbtSolveScreen online adapter", () => {
  it("does not expose CSV downloads for premium attempts", () => {
    render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={session.id}
          sessionOverride={session}
          allowCsvDownload={false}
        />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("button", { name: "CSV 다운로드" })).toBeNull();
  });

  it("keeps selection local until the learner leaves the question", () => {
    const onAnswerChange = vi.fn();
    const onQuestionLeave = vi.fn();
    render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={session.id}
          sessionOverride={session}
          onAnswerChange={onAnswerChange}
          onQuestionLeave={onQuestionLeave}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "2 나" }));
    expect(onAnswerChange).toHaveBeenCalledWith("question-1", "2");
    expect(onQuestionLeave).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /다음 문제/ }));
    expect(onQuestionLeave).toHaveBeenCalledTimes(1);
    expect(onQuestionLeave).toHaveBeenCalledWith("question-1");
  });

  it("opens the existing answer panel after a one-question reveal succeeds", async () => {
    const onAnswerRevealRequest = vi.fn().mockResolvedValue(true);
    render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={session.id}
          sessionOverride={session}
          canRevealAnswer={false}
          onAnswerRevealRequest={onAnswerRevealRequest}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "?" }));
    await waitFor(() => expect(screen.getByText("첫 번째 해설")).toBeTruthy());
    expect(onAnswerRevealRequest).toHaveBeenCalledWith("question-1");
  });

  it("links case numbers in revealed explanations and sources and follows the saved setting", () => {
    const example: TestSession = {
      ...session,
      questions: [{
        ...session.questions[0]!,
        question: "99다1234를 검토한 문제",
        choices: ["2001므1250의 판단", "나", "다", "라", "마"],
        explanation: "99다1234 및 2001므1250 판결을 참조한다.",
        source: "대법원 2005다73105 판결 <strong>참고 자료</strong>",
      }, session.questions[1]!],
    };
    render(<MemoryRouter><CbtSolveScreen sessionId={session.id} sessionOverride={example} /></MemoryRouter>);
    const main = within(screen.getByRole("main"));
    expect(main.queryAllByRole("link")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "?" }));
    expect(main.getAllByRole("link")).toHaveLength(3);
    for (const caseNumber of ["99다1234", "2001므1250", "2005다73105"]) {
      const link = main.getByRole("link", { name: `${caseNumber}, 국가법령정보센터에서 새 탭으로 열기` });
      expect(link.getAttribute("href")).toBe(`https://www.law.go.kr/LSW/precInfoP.do?mode=0&evtNo=${encodeURIComponent(caseNumber)}`);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
    expect(main.getByText("99다1234를 검토한 문제").closest("a")).toBeNull();
    expect(main.getByText("2001므1250의 판단").closest("a")).toBeNull();
    const source = main.getByRole("link", { name: "2005다73105, 국가법령정보센터에서 새 탭으로 열기" }).closest("p")!;
    expect(source.textContent).toBe("출처: 대법원 2005다73105 판결 <strong>참고 자료</strong>");
    expect(source.querySelector("strong")).toBeNull();

    act(() => useSettingsStore.getState().setPrecedentLinkProvider("off"));
    expect(main.queryAllByRole("link")).toHaveLength(0);
    expect(main.getByText("99다1234 및 2001므1250 판결을 참조한다.")).toBeTruthy();
    expect(main.getByText("대법원 2005다73105 판결 <strong>참고 자료</strong>")).toBeTruthy();
  });

  it("reveals every accepted choice while continuing to submit one selected answer", () => {
    const onAnswerChange = vi.fn();
    const multipleAnswers: TestSession = {
      ...session,
      questions: [{ ...session.questions[0]!, answer: "1, 2", my_answer: "2" }, session.questions[1]!],
    };
    render(
      <MemoryRouter>
        <CbtSolveScreen sessionId={session.id} sessionOverride={multipleAnswers} onAnswerChange={onAnswerChange} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "?" }));
    expect(screen.getByRole("button", { name: "1 가 정답" })).toBeTruthy();
    const selected = screen.getByRole("button", { name: "2 나 정답" });
    expect(selected.classList.contains("bg-emerald-50")).toBe(true);
    expect(selected.classList.contains("bg-red-50")).toBe(false);
    expect(screen.getByRole("button", { name: "3 다" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "1 가 정답" }));
    expect(onAnswerChange).toHaveBeenCalledExactlyOnceWith("question-1", "1");
  });

  it.each(["", "3"])("reveals a no-correct-choice question without marking every option as an answer (response: %s)", (response) => {
    const noCorrectChoice: TestSession = {
      ...session,
      questions: [{ ...session.questions[0]!, answer: "0", my_answer: response }, session.questions[1]!],
    };
    render(<MemoryRouter><CbtSolveScreen sessionId={session.id} sessionOverride={noCorrectChoice} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "?" }));
    expect(screen.getByText("정답 없음")).toBeTruthy();
    expect(screen.getByText("이 문항은 답을 고르지 않아도 정답으로 처리됩니다.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^[12345].*정답/ })).toBeNull();
    if (response) {
      const selected = screen.getByRole("button", { name: "3 다" });
      expect(selected.classList.contains("bg-emerald-50")).toBe(true);
      expect(selected.classList.contains("bg-red-50")).toBe(false);
    }
  });

  it("shows an in-place loading indicator while one answer is fetched", async () => {
    let resolveReveal: ((value: boolean) => void) | undefined;
    const onAnswerRevealRequest = vi.fn(() => new Promise<boolean>((resolve) => {
      resolveReveal = resolve;
    }));
    render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={session.id}
          sessionOverride={session}
          canRevealAnswer={false}
          onAnswerRevealRequest={onAnswerRevealRequest}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "?" }));
    expect(
      (screen.getByRole("button", { name: "정답과 해설을 불러오는 중" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    await act(async () => resolveReveal?.(true));
    await waitFor(() => expect(screen.getByText("첫 번째 해설")).toBeTruthy());
  });
});

describe("CbtSolveScreen keyboard shortcuts", () => {
  it("selects choices 1-5 and navigates with Enter and arrow keys on 5-choice questions", () => {
    const onAnswerChange = vi.fn();
    const onQuestionLeave = vi.fn();
    render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={session.id}
          sessionOverride={session}
          onAnswerChange={onAnswerChange}
          onQuestionLeave={onQuestionLeave}
        />
      </MemoryRouter>,
    );

    fireEvent.keyDown(window, { key: "3" });
    expect(onAnswerChange).toHaveBeenCalledWith("question-1", "3");
    fireEvent.keyDown(window, { key: "5" });
    expect(onAnswerChange).toHaveBeenCalledWith("question-1", "5");

    // Modifier keys are ignored.
    fireEvent.keyDown(window, { key: "1", ctrlKey: true });
    fireEvent.keyDown(window, { key: "1", metaKey: true });
    fireEvent.keyDown(window, { key: "1", altKey: true });
    expect(onAnswerChange).toHaveBeenCalledTimes(2);

    // At first question, ArrowLeft does nothing.
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByText("첫 번째 문제")).toBeTruthy();
    expect(onQuestionLeave).not.toHaveBeenCalled();

    // Enter advances to the next question.
    fireEvent.keyDown(window, { key: "Enter" });
    expect(screen.getByText("두 번째 문제")).toBeTruthy();
    expect(onQuestionLeave).toHaveBeenCalledWith("question-1");

    // At last question, Enter/ArrowRight stay on the last question without submitting.
    fireEvent.keyDown(window, { key: "Enter" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("두 번째 문제")).toBeTruthy();

    // ArrowLeft returns to the previous question, ArrowRight moves forward again.
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByText("첫 번째 문제")).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("두 번째 문제")).toBeTruthy();
  });

  it("maps 1 to O, 2 to X, ignores 3-5, and navigates on OX questions", () => {
    const onAnswerChange = vi.fn();
    const oxSession: TestSession = {
      ...session,
      type: "OX",
      questions: [
        { id: "ox-1", no: 1, question: "OX 첫 문항", answer: "O", my_answer: "", originalRow: {} },
        { id: "ox-2", no: 2, question: "OX 둘째 문항", answer: "X", my_answer: "", originalRow: {} },
      ],
    };
    render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={oxSession.id}
          sessionOverride={oxSession}
          onAnswerChange={onAnswerChange}
        />
      </MemoryRouter>,
    );

    fireEvent.keyDown(window, { key: "1" });
    expect(onAnswerChange).toHaveBeenLastCalledWith("ox-1", "O");
    fireEvent.keyDown(window, { key: "2" });
    expect(onAnswerChange).toHaveBeenLastCalledWith("ox-1", "X");
    fireEvent.keyDown(window, { key: "3" });
    fireEvent.keyDown(window, { key: "4" });
    fireEvent.keyDown(window, { key: "5" });
    expect(onAnswerChange).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("OX 둘째 문항")).toBeTruthy();
  });

  it("advances on Enter after selecting a choice and respects dialogs, OMR sheet, inert wrapper, and focused controls", () => {
    const onAnswerChange = vi.fn();
    const selectedSession: TestSession = {
      ...session,
      total_questions: 3,
      questions: [
        { ...session.questions[0]!, my_answer: "2" },
        { ...session.questions[1]!, my_answer: "" },
        {
          id: "question-3",
          no: 3,
          question: "세 번째 문제",
          choices: ["가", "나", "다", "라", "마"],
          answer: "3",
          my_answer: "",
          originalRow: {},
        },
      ],
    };
    const { container } = render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={selectedSession.id}
          sessionOverride={selectedSession}
          onAnswerChange={onAnswerChange}
        />
      </MemoryRouter>,
    );

    // Clicking/focusing an already-selected choice button still lets Enter advance cleanly.
    const selectedChoice = screen.getByRole("button", { name: "2 나" });
    selectedChoice.focus();
    fireEvent.keyDown(selectedChoice, { key: "Enter" });
    expect(screen.getByText("두 번째 문제")).toBeTruthy();
    expect(document.activeElement).not.toBe(selectedChoice);

    // Focus on another button (like ? or 이전 문제) keeps Enter from hijacking it.
    const prevButton = screen.getByRole("button", { name: /이전 문제/ });
    prevButton.focus();
    fireEvent.keyDown(prevButton, { key: "Enter" });
    expect(screen.getByText("두 번째 문제")).toBeTruthy();

    // Pause dialog disables keyboard shortcuts.
    fireEvent.click(screen.getByRole("button", { name: "일시 중단" }));
    fireEvent.keyDown(window, { key: "1" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(onAnswerChange).not.toHaveBeenCalled();
    expect(screen.getByText("두 번째 문제")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "계속 풀기" }));

    // Mobile OMR sheet disables keyboard shortcuts.
    fireEvent.click(screen.getByRole("button", { name: "OMR 빠른 이동 열기" }));
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("두 번째 문제")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));

    // Inert ancestor (e.g., pending online submit/pause) disables keyboard shortcuts.
    container.setAttribute("inert", "");
    fireEvent.keyDown(window, { key: "1" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(onAnswerChange).not.toHaveBeenCalled();
    expect(screen.getByText("두 번째 문제")).toBeTruthy();
    container.removeAttribute("inert");
  });

  it("does not interfere with typing or double-advance on short-answer inputs", () => {
    const onAnswerChange = vi.fn();
    const shortSession: TestSession = {
      ...session,
      type: "short",
      total_questions: 3,
      questions: [
        { id: "short-1", no: 1, question: "단답 1", answer: "답1", my_answer: "", originalRow: {} },
        { id: "short-2", no: 2, question: "단답 2", answer: "답2", my_answer: "", originalRow: {} },
        { id: "short-3", no: 3, question: "단답 3", answer: "답3", my_answer: "", originalRow: {} },
      ],
    };
    render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={shortSession.id}
          sessionOverride={shortSession}
          onAnswerChange={onAnswerChange}
        />
      </MemoryRouter>,
    );

    const input = screen.getByRole("textbox");
    input.focus();
    fireEvent.keyDown(input, { key: "1" });
    fireEvent.keyDown(input, { key: "ArrowRight" });
    fireEvent.keyDown(input, { key: "q", code: "KeyQ" });
    fireEvent.keyDown(input, { key: "w", code: "KeyW" });
    expect(onAnswerChange).not.toHaveBeenCalled();
    expect(screen.getByText("단답 1")).toBeTruthy();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("단답 2")).toBeTruthy();
  });

  it("toggles explanation with Q and bookmark with W, including Korean IME key codes", async () => {
    const onBookmarkChange = vi.fn();
    let resolveReveal: ((value: boolean) => void) | undefined;
    const onAnswerRevealRequest = vi.fn(() => new Promise<boolean>((resolve) => {
      resolveReveal = resolve;
    }));
    render(
      <MemoryRouter>
        <CbtSolveScreen
          sessionId={session.id}
          sessionOverride={session}
          canRevealAnswer={false}
          onAnswerRevealRequest={onAnswerRevealRequest}
          onBookmarkChange={onBookmarkChange}
        />
      </MemoryRouter>,
    );

    // Q triggers explanation reveal and ignores duplicate presses while loading.
    fireEvent.keyDown(window, { key: "q", code: "KeyQ" });
    fireEvent.keyDown(window, { key: "q", code: "KeyQ" });
    expect(onAnswerRevealRequest).toHaveBeenCalledTimes(1);
    expect(onAnswerRevealRequest).toHaveBeenCalledWith("question-1");

    await act(async () => resolveReveal?.(true));
    await waitFor(() => expect(screen.getByText("첫 번째 해설")).toBeTruthy());

    // Pressing Q again (even under Korean IME layout) hides the explanation.
    fireEvent.keyDown(window, { key: "ㅂ", code: "KeyQ" });
    expect(screen.queryByText("첫 번째 해설")).toBeNull();

    // W toggles bookmark (both English and Korean IME key code) and ignores modifier shortcuts.
    fireEvent.keyDown(window, { key: "w", code: "KeyW" });
    fireEvent.keyDown(window, { key: "ㅈ", code: "KeyW" });
    fireEvent.keyDown(window, { key: "w", code: "KeyW", metaKey: true });
    expect(onBookmarkChange).toHaveBeenCalledTimes(2);
    expect(onBookmarkChange).toHaveBeenCalledWith("question-1");
  });
});
