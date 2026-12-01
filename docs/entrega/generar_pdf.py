"""Genera el PDF único que se sube al EVA.
Uso: python docs/entrega/generar_pdf.py --nombre "Nombres y Apellidos" --repo https://github.com/USUARIO/reto-bi --video https://...
Requiere: pip install reportlab
"""
import argparse
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

a = argparse.ArgumentParser()
a.add_argument("--nombre", default="Charles Toaza")
a.add_argument("--repo", default="")
a.add_argument("--video", default="")
a.add_argument("--salida", default=str(Path(__file__).with_name("Reto_BI_Charles_Toaza.pdf")))
o = a.parse_args()

st = getSampleStyleSheet()
h1 = ParagraphStyle("h1", parent=st["Title"], fontSize=20, alignment=0, spaceAfter=4)
sub = ParagraphStyle("sub", parent=st["Normal"], textColor=colors.HexColor("#5b6675"), fontSize=10)
lab = ParagraphStyle("lab", parent=st["Normal"], fontName="Helvetica-Bold", fontSize=9, textColor=colors.HexColor("#5b6675"))
body = ParagraphStyle("body", parent=st["Normal"], fontSize=11, leading=15)


def enlace(url):
    return Paragraph(f'<link href="{url}" color="#257de0">{url}</link>', body) if url else Paragraph('<font color="#c0392b">[pegar enlace aquí]</font>', body)


descripcion = (
    "<b>PyPI Decide</b> es una aplicación web de inteligencia de negocios (React + ECharts, FastAPI y PostgreSQL) que explota los datos del "
    "Reto ETL «dos fuentes, una decisión». Ayuda a equipos de desarrollo a decidir <b>qué paquetes Python de Kenneth Reitz conviene adoptar</b>, "
    "combinando adopción (descargas del último mes, JSON) y mantenimiento (días desde el último release, web scraping de PyPI). "
    "El panel incluye 6 KPI, 4 gráficos, tabla de prioridades, comparación de los tres escenarios del ETL (base, cambio que altera la decisión y "
    "cambio que la conserva) y un simulador que modifica los umbrales de la regla sin alterar la base de datos. "
    "Los resultados fueron contrastados con 39 consultas SQL independientes (39/39 correctas)."
)
filas = [
    [Paragraph("NOMBRES Y APELLIDOS", lab), Paragraph(o.nombre, body)],
    [Paragraph("APLICACIÓN", lab), Paragraph("PyPI Decide · Reto BI: del ETL al dashboard decisional", body)],
    [Paragraph("PROBLEMA ABORDADO", lab), Paragraph(descripcion, body)],
    [Paragraph("REPOSITORIO GITHUB", lab), enlace(o.repo)],
    [Paragraph("VIDEO DE DEMOSTRACIÓN", lab), enlace(o.video)],
]
t = Table(filas, colWidths=[4.2 * cm, 12.8 * cm])
t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.5, colors.HexColor("#dfe4ea")),
                       ("TOPPADDING", (0, 0), (-1, -1), 9), ("BOTTOMPADDING", (0, 0), (-1, -1), 9)]))
doc = SimpleDocTemplate(o.salida, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=2.2 * cm, bottomMargin=2 * cm,
                        title="Reto BI · PyPI Decide", author=o.nombre)
doc.build([Paragraph("Reto BI: del ETL al dashboard decisional", h1), Paragraph("Entrega · Inteligencia de negocios", sub), Spacer(1, 18), t])
print("PDF generado:", o.salida)
