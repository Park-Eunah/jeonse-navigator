"""상담 요약을 PDF로 만든다."""

from fpdf import FPDF

from app import config

FONT_DIR = config.BACKEND_DIR / "assets"
TEXT = (36, 48, 42)
MUTED = (86, 99, 91)


def make_pdf(summary: dict) -> bytes:
    pdf = FPDF(format="A4")
    pdf.set_title("상담 요약")
    pdf.set_margin(22)
    pdf.set_auto_page_break(True, margin=20)
    pdf.add_font("Plex", "", FONT_DIR / "IBMPlexSansKR-Regular.ttf")
    pdf.add_font("Plex", "B", FONT_DIR / "IBMPlexSansKR-Bold.ttf")
    pdf.add_page()

    def write(text: str, size: float = 11, style: str = "", color: tuple = TEXT) -> None:
        pdf.set_font("Plex", style, size)
        pdf.set_text_color(*color)
        pdf.multi_cell(0, size * 0.6, text, align="L", new_x="LMARGIN", new_y="NEXT")

    def section(title: str, lines: list[str]) -> None:
        if not lines:
            return
        pdf.ln(6)
        write(title, 13, "B")
        pdf.ln(1)
        for line in lines:
            write(line)
            pdf.ln(1)

    write("상담 요약", 22, "B")
    pdf.ln(1)
    write(f"전세보증금 반환 절차 내비게이터\n{summary['date']}", 10, color=MUTED)
    pdf.ln(4)
    pdf.set_draw_color(*TEXT)
    pdf.set_line_width(0.5)
    pdf.line(pdf.l_margin, pdf.get_y(), pdf.w - pdf.r_margin, pdf.get_y())

    section("내 상황", [summary["situation"]])
    section("할 일", [f"{n}. {todo}" for n, todo in enumerate(summary["todos"], 1)])
    section("필요한 서류", [summary["documents"]] if summary["documents"] else [])
    section("질문과 답", [f"{q['question']} {q['answer']}" for q in summary["questions"]])

    pdf.ln(6)
    write(f"근거: {', '.join(summary['sources'])}", 10, color=MUTED)
    write("법률 자문이 아닌 참고 자료예요.", 10, color=MUTED)
    return bytes(pdf.output())
