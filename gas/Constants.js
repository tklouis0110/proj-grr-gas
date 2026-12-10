// このファイルは生成器が書き出す（python -m src.gas_constants --out gas/Constants.js）。
// 手で直さない。定義は生成器にある: シート名・名前・台帳の列は src/spec.py、測る順番の
// 表の形と転記の読み先は src/gas_constants.py、PDF のリンクの形は src/printing.py、
// メモと入力の案内の文は 3 言語でビルドしたブック（src/localization.py・src/locales/ui.json。
// 案内の文の組み方とロケールは src/fixups.py）、メニューと窓の文は src/locales/gas.json。
var GRR_CONSTANTS = {
  "sheets": {
    "config": "Config",
    "order": "Order",
    "report": "Report"
  },
  "languageCell": "B4",
  "languages": [
    "ja",
    "en",
    "th"
  ],
  "locales": {
    "ja": "ja_JP",
    "en": "en_US",
    "th": "th_TH"
  },
  "languageKey": "grr.language.applied",
  "notes": [
    {
      "sheet": "Config",
      "row": 4,
      "column": 2,
      "rows": 25,
      "columns": 1,
      "cells": [
        [
          4,
          2,
          0
        ],
        [
          5,
          2,
          1
        ],
        [
          6,
          2,
          2
        ],
        [
          7,
          2,
          3
        ],
        [
          8,
          2,
          4
        ],
        [
          9,
          2,
          5
        ],
        [
          10,
          2,
          6
        ],
        [
          11,
          2,
          7
        ],
        [
          12,
          2,
          8
        ],
        [
          13,
          2,
          9
        ],
        [
          14,
          2,
          10
        ],
        [
          15,
          2,
          11
        ],
        [
          16,
          2,
          12
        ],
        [
          17,
          2,
          13
        ],
        [
          18,
          2,
          14
        ],
        [
          19,
          2,
          15
        ],
        [
          20,
          2,
          16
        ],
        [
          21,
          2,
          17
        ],
        [
          22,
          2,
          18
        ],
        [
          23,
          2,
          19
        ],
        [
          24,
          2,
          20
        ],
        [
          25,
          2,
          21
        ],
        [
          26,
          2,
          22
        ],
        [
          27,
          2,
          23
        ],
        [
          28,
          2,
          24
        ]
      ]
    },
    {
      "sheet": "Input",
      "row": 4,
      "column": 2,
      "rows": 1,
      "columns": 1,
      "cells": [
        [
          4,
          2,
          25
        ]
      ]
    }
  ],
  "validations": [
    {
      "sheet": "Config",
      "range": "B4",
      "text": 26
    },
    {
      "sheet": "Config",
      "range": "B9",
      "text": 27
    },
    {
      "sheet": "Config",
      "range": "B10",
      "text": 27
    },
    {
      "sheet": "Config",
      "range": "B11",
      "text": 28
    },
    {
      "sheet": "Config",
      "range": "B12",
      "text": 29
    },
    {
      "sheet": "Config",
      "range": "B13",
      "text": 30
    },
    {
      "sheet": "Config",
      "range": "B14",
      "text": 29
    },
    {
      "sheet": "Config",
      "range": "B18",
      "text": 31
    },
    {
      "sheet": "Config",
      "range": "B20",
      "text": 32
    },
    {
      "sheet": "Config",
      "range": "B21",
      "text": 33
    },
    {
      "sheet": "Config",
      "range": "B22",
      "text": 34
    },
    {
      "sheet": "Config",
      "range": "B23",
      "text": 34
    },
    {
      "sheet": "Config",
      "range": "B24",
      "text": 35
    },
    {
      "sheet": "Config",
      "range": "B25",
      "text": 36
    },
    {
      "sheet": "Config",
      "range": "B26",
      "text": 37
    },
    {
      "sheet": "Config",
      "range": "B27",
      "text": 38
    },
    {
      "sheet": "Input",
      "range": "B4:K6",
      "text": 27
    },
    {
      "sheet": "Input",
      "range": "B9:K11",
      "text": 27
    },
    {
      "sheet": "Input",
      "range": "B14:K16",
      "text": 27
    }
  ],
  "texts": [
    [
      "画面の言語。見出し・判定の文・図の題はすぐに替わり、メモと入力の案内の文はファイルに付いたスクリプトが替えます。言語はファイルに 1 つです。",
      "Screen language. Headings, verdict texts and chart titles switch at once; notes and input help are switched by the script attached to this file. One language per file.",
      "ภาษาที่แสดง หัวข้อ ข้อความผลตัดสิน และชื่อแผนภูมิจะเปลี่ยนทันที ส่วนบันทึกย่อและข้อความช่วยป้อนข้อมูลจะเปลี่ยนโดยสคริปต์ที่แนบกับไฟล์นี้ ภาษามีหนึ่งเดียวต่อไฟล์"
    ],
    [
      "台帳で計測器をまとめるキーです。台帳と同じ書き方で入れます（大文字・小文字・全角・空白も区別します）。空なら転記しません。",
      "Key that groups the gauge in the ledger. Type it exactly as in the ledger (case, full-width characters and spaces count). Without it, the study is not transferred.",
      "คีย์ที่ใช้รวมเครื่องมือวัดในทะเบียน ให้พิมพ์ให้ตรงกับในทะเบียน (ตัวพิมพ์ใหญ่เล็ก อักขระเต็มความกว้าง และช่องว่างถือว่าต่างกัน) ถ้าว่างจะไม่ถ่ายโอน"
    ],
    [
      "計測器の名前（報告と台帳に出します）。",
      "Gauge name (shown in the report and the ledger).",
      "ชื่อเครื่องมือวัด (แสดงในรายงานและทะเบียน)"
    ],
    [
      "測る特性値の名前（例: 外径）。",
      "Name of the measured characteristic (e.g. outer diameter).",
      "ชื่อคุณลักษณะที่วัด (เช่น เส้นผ่านศูนย์กลางภายนอก)"
    ],
    [
      "測定値の単位（例: mm）。",
      "Unit of the measurements (e.g. mm).",
      "หน่วยของค่าที่วัด (เช่น mm)"
    ],
    [
      "規格の下限。片方だけでも空でもかまいません。公差は上限と下限の両方があり、上限が下限より大きいときだけ出します。",
      "Lower spec limit. One or both limits may be blank. The tolerance is used only when both are given and USL is greater than LSL.",
      "ขีดจำกัดล่าง เว้นว่างข้างใดข้างหนึ่งหรือทั้งสองข้างได้ พิกัดความเผื่อจะคำนวณเมื่อมีทั้งสองค่าและ USL มากกว่า LSL เท่านั้น"
    ],
    [
      "規格の上限。上限が下限以下なら、公差は無いものとして警告を出します。",
      "Upper spec limit. If USL is not greater than LSL, the tolerance is treated as missing and a warning is shown.",
      "ขีดจำกัดบน ถ้า USL ไม่มากกว่า LSL จะถือว่าไม่มีพิกัดความเผื่อและแสดงคำเตือน"
    ],
    [
      "計測器の最小の読み。公差の 10 分の 1 より粗いと注意を出します（判定は変えません）。",
      "Smallest reading of the gauge. A note is shown if it is coarser than one tenth of the tolerance (the verdict does not change).",
      "ค่าอ่านต่ำสุดของเครื่องมือวัด ถ้าหยาบกว่าหนึ่งในสิบของพิกัดความเผื่อจะแสดงหมายเหตุ (ผลตัดสินไม่เปลี่ยน)"
    ],
    [
      "測定者の数（2〜3）。Input の使わない行は灰色になり、計算に入りません。",
      "Number of appraisers (2-3). Unused rows in Input turn grey and are left out of the calculation.",
      "จำนวนผู้วัด (2-3) แถวที่ไม่ใช้ใน Input จะเป็นสีเทาและไม่นำมาคำนวณ"
    ],
    [
      "部品の数（5〜10）。Input の使わない列は灰色になり、計算に入りません。",
      "Number of parts (5-10). Unused columns in Input turn grey and are left out of the calculation.",
      "จำนวนชิ้นงาน (5-10) คอลัมน์ที่ไม่ใช้ใน Input จะเป็นสีเทาและไม่นำมาคำนวณ"
    ],
    [
      "1 人が 1 つの部品を測る回数（2〜3）。",
      "Number of times each appraiser measures each part (2-3).",
      "จำนวนครั้งที่ผู้วัดแต่ละคนวัดชิ้นงานแต่ละชิ้น (2-3)"
    ],
    [
      "測定者 A の名前（Input の行の見出しに出します）。",
      "Name of appraiser A (shown in the Input row labels).",
      "ชื่อผู้วัด A (แสดงที่หัวแถวใน Input)"
    ],
    [
      "測定者 B の名前。",
      "Name of appraiser B.",
      "ชื่อผู้วัด B"
    ],
    [
      "測定者 C の名前（a = 3 のとき）。",
      "Name of appraiser C (when a = 3).",
      "ชื่อผู้วัด C (เมื่อ a = 3)"
    ],
    [
      "調査日。年を付けて yyyy-mm-dd で入れます（例 2026-12-09）。次回期限はこの日から数えます。",
      "Study date. Type it with the year as yyyy-mm-dd (e.g. 2026-12-09). The next due date counts from this date.",
      "วันที่ศึกษา ให้พิมพ์พร้อมปีในรูปแบบ yyyy-mm-dd ปีคริสต์ศักราช (เช่น 2026-12-09) กำหนดครั้งถัดไปนับจากวันนี้"
    ],
    [
      "調査を行った人。",
      "Person who performed the study.",
      "ผู้ที่ดำเนินการศึกษา"
    ],
    [
      "判定に使う方式。ANOVA（既定。交互作用を分けられます）か AR（平均・範囲法）。",
      "Method used for the verdict: ANOVA (default; separates the interaction) or AR (Average and Range).",
      "วิธีที่ใช้ตัดสิน: ANOVA (ค่าเริ่มต้น แยกอันตรกิริยาได้) หรือ AR (ค่าเฉลี่ยและพิสัย)"
    ],
    [
      "%GRR の分母。TV（全変動。既定）か TOL（公差）。TOL で公差が無ければ判定不可です。",
      "Denominator of %GRR: TV (total variation; default) or TOL (tolerance). With TOL and no tolerance, there is no verdict.",
      "ตัวหารของ %GRR: TV (ความผันแปรรวม ค่าเริ่มต้น) หรือ TOL (พิกัดความเผื่อ) ถ้าเลือก TOL แต่ไม่มีพิกัดความเผื่อ จะตัดสินไม่ได้"
    ],
    [
      "%GRR がこの値以下なら合格（既定 10）。比べるのは丸める前の値です。",
      "PASS if %GRR is at or below this value (default 10). The unrounded value is compared.",
      "ผ่านถ้า %GRR ไม่เกินค่านี้ (ค่าเริ่มต้น 10) เปรียบเทียบด้วยค่าก่อนปัดเศษ"
    ],
    [
      "%GRR がこの値を超えると不合格（既定 30）。合格の線以上にします。",
      "FAIL if %GRR is above this value (default 30). Must not be below the acceptable limit.",
      "ไม่ผ่านถ้า %GRR เกินค่านี้ (ค่าเริ่มต้น 30) ต้องไม่น้อยกว่าเกณฑ์ผ่าน"
    ],
    [
      "ndc がこの値より小さいと、合格を条件付きに下げます（既定 5）。",
      "If ndc is below this value, PASS is lowered to CONDITIONAL (default 5).",
      "ถ้า ndc น้อยกว่าค่านี้ ผลผ่านจะลดเป็นผ่านแบบมีเงื่อนไข (ค่าเริ่มต้น 5)"
    ],
    [
      "%GRR（公差）に使う幅。6（既定。AIAG 第 4 版）か 5.15。",
      "Spread for %GRR of tolerance: 6 (default; AIAG 4th edition) or 5.15.",
      "ช่วงที่ใช้คิด %GRR ของพิกัดความเผื่อ: 6 (ค่าเริ่มต้น AIAG ฉบับที่ 4) หรือ 5.15"
    ],
    [
      "交互作用の p がこの値以上なら、交互作用を誤差にまとめます（既定 0.25）。",
      "If the interaction p-value is at or above this value, the interaction is pooled into the error (default 0.25).",
      "ถ้าค่า p ของอันตรกิริยาไม่น้อยกว่าค่านี้ จะรวมอันตรกิริยาเข้ากับความคลาดเคลื่อน (ค่าเริ่มต้น 0.25)"
    ],
    [
      "次回期限 = 調査日 + この月数（既定 12）。空なら期限を出しません。",
      "Next due date = study date + this many months (default 12). Blank means no due date.",
      "กำหนดครั้งถัดไป = วันที่ศึกษา + จำนวนเดือนนี้ (ค่าเริ่มต้น 12) ถ้าว่างจะไม่แสดงกำหนด"
    ],
    [
      "台帳のスプレッドシートの URL。空なら転記しません。転記には台帳の編集の権限が要ります。",
      "URL of the ledger spreadsheet. Without it, the study is not transferred. Transferring needs edit access to the ledger.",
      "URL ของสเปรดชีตทะเบียน ถ้าว่างจะไม่ถ่ายโอน การถ่ายโอนต้องมีสิทธิ์แก้ไขทะเบียน"
    ],
    [
      "値は部品の番号の列に入れます（測る順番は Order）。使うのは a・r・n の内側だけで、灰色のセルは計算に入りません。範囲 R が赤のセルは UCL_R を超えています（再測定を検討）。",
      "Enter values in the column of the part number (the measuring order is on Order). Only cells inside a, r and n are used; grey cells are left out. A red range R is above UCL_R (consider re-measuring).",
      "ป้อนค่าในคอลัมน์ตามหมายเลขชิ้นงาน (ลำดับการวัดอยู่ที่ Order) ใช้เฉพาะเซลล์ภายใน a, r และ n เซลล์สีเทาไม่นำมาคำนวณ พิสัย R สีแดงคือเกิน UCL_R (ควรพิจารณาวัดซ้ำ)"
    ],
    [
      "入力の誤り\nja,en,th から選んでください。",
      "Invalid entry\nSelect one of ja,en,th.",
      "ข้อมูลไม่ถูกต้อง\nโปรดเลือกจาก ja,en,th"
    ],
    [
      "入力の誤り\n数を入れてください。",
      "Invalid entry\nEnter a number.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนตัวเลข"
    ],
    [
      "入力の誤り\n0 以上の数を入れてください。",
      "Invalid entry\nEnter a number of 0 or more.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนตัวเลขตั้งแต่ 0 ขึ้นไป"
    ],
    [
      "入力の誤り\n2〜3 の整数を入れてください。",
      "Invalid entry\nEnter a whole number from 2 to 3.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนจำนวนเต็มตั้งแต่ 2 ถึง 3"
    ],
    [
      "入力の誤り\n5〜10 の整数を入れてください。",
      "Invalid entry\nEnter a whole number from 5 to 10.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนจำนวนเต็มตั้งแต่ 5 ถึง 10"
    ],
    [
      "入力の誤り\n2000-01-01〜2100-12-31 の日付を yyyy-mm-dd で入れてください。",
      "Invalid entry\nEnter a date from 2000-01-01 to 2100-12-31 as yyyy-mm-dd.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนวันที่ตั้งแต่ 2000-01-01 ถึง 2100-12-31 ในรูปแบบ yyyy-mm-dd (ปีคริสต์ศักราช)"
    ],
    [
      "入力の誤り\nANOVA,AR から選んでください。",
      "Invalid entry\nSelect one of ANOVA,AR.",
      "ข้อมูลไม่ถูกต้อง\nโปรดเลือกจาก ANOVA,AR"
    ],
    [
      "入力の誤り\nTV,TOL から選んでください。",
      "Invalid entry\nSelect one of TV,TOL.",
      "ข้อมูลไม่ถูกต้อง\nโปรดเลือกจาก TV,TOL"
    ],
    [
      "入力の誤り\n0〜100 の数を入れてください。",
      "Invalid entry\nEnter a number from 0 to 100.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนตัวเลขตั้งแต่ 0 ถึง 100"
    ],
    [
      "入力の誤り\n1〜100 の整数を入れてください。",
      "Invalid entry\nEnter a whole number from 1 to 100.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนจำนวนเต็มตั้งแต่ 1 ถึง 100"
    ],
    [
      "入力の誤り\n6,5.15 から選んでください。",
      "Invalid entry\nSelect one of 6,5.15.",
      "ข้อมูลไม่ถูกต้อง\nโปรดเลือกจาก 6,5.15"
    ],
    [
      "入力の誤り\n0〜1 の数を入れてください。",
      "Invalid entry\nEnter a number from 0 to 1.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนตัวเลขตั้งแต่ 0 ถึง 1"
    ],
    [
      "入力の誤り\n1〜120 の整数を入れてください。",
      "Invalid entry\nEnter a whole number from 1 to 120.",
      "ข้อมูลไม่ถูกต้อง\nโปรดป้อนจำนวนเต็มตั้งแต่ 1 ถึง 120"
    ]
  ],
  "ui": {
    "menu.title": [
      "GRR",
      "GRR",
      "GRR"
    ],
    "menu.order": [
      "測る順番を作る",
      "Make measuring order",
      "สร้างลำดับการวัด"
    ],
    "menu.transfer": [
      "台帳へ転記",
      "Transfer to ledger",
      "ถ่ายโอนไปยังทะเบียน"
    ],
    "menu.pdf": [
      "報告の PDF",
      "Report PDF",
      "PDF ของรายงาน"
    ],
    "menu.language": [
      "言語を当て直す",
      "Reapply language",
      "ใช้ภาษาอีกครั้ง"
    ],
    "transfer.title": [
      "台帳へ転記",
      "Transfer to ledger",
      "ถ่ายโอนไปยังทะเบียน"
    ],
    "transfer.verdict": [
      "判定が出ていないので転記しません: {reason}",
      "There is no verdict, so the study is not transferred: {reason}",
      "ยังไม่มีผลตัดสิน จึงไม่ถ่ายโอน: {reason}"
    ],
    "transfer.gauge_id": [
      "Config の計測器の番号が空なので転記しません。",
      "The gauge ID in Config is blank, so the study is not transferred.",
      "หมายเลขเครื่องมือวัดใน Config ว่าง จึงไม่ถ่ายโอน"
    ],
    "transfer.gauge_space": [
      "Config の計測器の番号の前か後ろに空白があります。台帳では別の計測器になるので、空白を消してから転記してください。",
      "The gauge ID in Config starts or ends with a space. The ledger would treat it as another gauge, so remove the space and transfer again.",
      "หมายเลขเครื่องมือวัดใน Config มีช่องว่างที่ต้นหรือท้าย ทะเบียนจะถือว่าเป็นเครื่องมือวัดอื่น โปรดลบช่องว่างแล้วถ่ายโอนอีกครั้ง"
    ],
    "transfer.gauge_text": [
      "Config の計測器の番号が文字ではありません（数になっています）。セルの表示形式を書式なしテキストにして、番号を入れ直してから転記してください。",
      "The gauge ID in Config is not text (it became a number). Set the cell format to plain text, type the ID again and transfer again.",
      "หมายเลขเครื่องมือวัดใน Config ไม่ใช่ข้อความ (กลายเป็นตัวเลข) โปรดตั้งรูปแบบเซลล์เป็นข้อความธรรมดา พิมพ์หมายเลขใหม่ แล้วถ่ายโอนอีกครั้ง"
    ],
    "transfer.names": [
      "このファイルに次の名前付き範囲がないので転記しません: {names}",
      "This file is missing these named ranges, so the study is not transferred: {names}",
      "ไฟล์นี้ไม่มีช่วงที่ตั้งชื่อต่อไปนี้ จึงไม่ถ่ายโอน: {names}"
    ],
    "transfer.timezone": [
      "この調査ファイル（{study}）と台帳（{ledger}）のタイムゾーンが違います。日付がずれるので転記しません。ファイルの設定でそろえてください。",
      "This study file ({study}) and the ledger ({ledger}) have different time zones. Dates would shift, so the study is not transferred. Align them in the file settings.",
      "ไฟล์การศึกษานี้ ({study}) และทะเบียน ({ledger}) มีเขตเวลาต่างกัน วันที่จะคลาดเคลื่อน จึงไม่ถ่ายโอน โปรดตั้งให้ตรงกันในการตั้งค่าไฟล์"
    ],
    "transfer.full": [
      "台帳の Ledger の行が足りません（{rows} 行）。台帳を新しくする時期をオーナーと決めてください。",
      "The Ledger sheet has no free rows ({rows} rows). Decide with the owner when to start a new ledger.",
      "ชีต Ledger ไม่มีแถวว่าง ({rows} แถว) โปรดตกลงกับเจ้าของว่าจะเริ่มทะเบียนใหม่เมื่อใด"
    ],
    "transfer.gauge_name": [
      "Config の計測器の名前が空なので転記しません。",
      "The gauge name in Config is blank, so the study is not transferred.",
      "ชื่อเครื่องมือวัดใน Config ว่าง จึงไม่ถ่ายโอน"
    ],
    "transfer.reused": [
      "台帳の {row} 行目は、このファイルから転記した別の調査（計測器 {gauge}・調査日 {date}）です。書き直すと前の調査の行が消えるので転記しません。新しい調査は雛形の「コピーを作成」で新しいファイルにしてください。",
      "Row {row} of the ledger is another study transferred from this file (gauge {gauge}, study date {date}). Overwriting it would erase that study, so the study is not transferred. Make a new file for a new study with \"Make a copy\" of the template.",
      "แถว {row} ของทะเบียนเป็นการศึกษาอื่นที่ถ่ายโอนจากไฟล์นี้ (เครื่องมือวัด {gauge} วันที่ศึกษา {date}) การเขียนทับจะลบการศึกษานั้น จึงไม่ถ่ายโอน โปรดสร้างไฟล์ใหม่สำหรับการศึกษาใหม่ด้วย \"ทำสำเนา\" จากแม่แบบ"
    ],
    "transfer.ledger_columns": [
      "台帳の Ledger の列の数が {found} で、このファイルが書く {wanted} 列と違います。台帳と雛形の版を確かめてください。",
      "The Ledger sheet has {found} columns, not the {wanted} columns this file writes. Check the versions of the ledger and the template.",
      "ชีต Ledger มี {found} คอลัมน์ ไม่ตรงกับ {wanted} คอลัมน์ที่ไฟล์นี้เขียน โปรดตรวจสอบรุ่นของทะเบียนและแม่แบบ"
    ],
    "transfer.collision": [
      "台帳の {row} 行目に書いた後で読み直すと、別の調査の行でした（同時に転記した人がいます）。台帳を確かめて、もう一度転記してください。",
      "After writing row {row}, the ledger shows another study there (someone transferred at the same time). Check the ledger and transfer again.",
      "หลังจากเขียนแถว {row} ทะเบียนแสดงการศึกษาอื่นในแถวนั้น (มีผู้อื่นถ่ายโอนพร้อมกัน) โปรดตรวจสอบทะเบียนแล้วถ่ายโอนอีกครั้ง"
    ],
    "order.names": [
      "このファイルに次の名前付き範囲がないので、測る順番を作りません: {names}",
      "This file is missing these named ranges, so the measuring order is not made: {names}",
      "ไฟล์นี้ไม่มีช่วงที่ตั้งชื่อต่อไปนี้ จึงไม่สร้างลำดับการวัด: {names}"
    ],
    "transfer.study_date": [
      "Config の調査日が日付でないので転記しません。",
      "The study date in Config is not a date, so the study is not transferred.",
      "วันที่ศึกษาใน Config ไม่ใช่วันที่ จึงไม่ถ่ายโอน"
    ],
    "transfer.ledger_url": [
      "Config の台帳の URL が空か、スプレッドシートの URL ではありません。",
      "The ledger URL in Config is blank or is not a spreadsheet URL.",
      "URL ทะเบียนใน Config ว่างหรือไม่ใช่ URL ของสเปรดชีต"
    ],
    "transfer.ledger_open": [
      "台帳を開けません。URL と、台帳の編集の権限を確かめてください。",
      "The ledger cannot be opened. Check the URL and your edit access to the ledger.",
      "เปิดทะเบียนไม่ได้ โปรดตรวจสอบ URL และสิทธิ์แก้ไขทะเบียน"
    ],
    "transfer.ledger_sheet": [
      "台帳に Ledger のシートがありません。Config の台帳の URL を確かめてください。",
      "The ledger has no Ledger sheet. Check the ledger URL in Config.",
      "ทะเบียนไม่มีชีต Ledger โปรดตรวจสอบ URL ทะเบียนใน Config"
    ],
    "transfer.confirm": [
      "この調査は台帳の {row} 行目にもう転記してあります。今の値で書き直しますか？",
      "This study is already in row {row} of the ledger. Overwrite it with the current values?",
      "การศึกษานี้ถ่ายโอนไว้แล้วที่แถว {row} ของทะเบียน ต้องการเขียนทับด้วยค่าปัจจุบันหรือไม่"
    ],
    "transfer.cancelled": [
      "転記をやめました。台帳は変えていません。",
      "Transfer cancelled. The ledger was not changed.",
      "ยกเลิกการถ่ายโอนแล้ว ทะเบียนไม่มีการเปลี่ยนแปลง"
    ],
    "transfer.done": [
      "台帳の {row} 行目に書きました。",
      "Written to row {row} of the ledger.",
      "เขียนลงแถว {row} ของทะเบียนแล้ว"
    ],
    "transfer.near": [
      "台帳の転記は {count} 行です。Latest が見るのは 1,000 行までです。台帳を新しくする時期をオーナーと決めてください。",
      "The ledger has {count} rows. Latest reads only the first 1,000 rows. Decide with the owner when to start a new ledger.",
      "ทะเบียนมี {count} แถว Latest อ่านได้เพียง 1,000 แถวแรก โปรดตกลงกับเจ้าของว่าจะเริ่มทะเบียนใหม่เมื่อใด"
    ],
    "transfer.over": [
      "台帳の転記は {count} 行で、1,000 行を超えました。この行は Latest に出ません。",
      "The ledger has {count} rows, more than 1,000. This row does not appear in Latest.",
      "ทะเบียนมี {count} แถว เกิน 1,000 แถวแล้ว แถวนี้จะไม่แสดงใน Latest"
    ],
    "order.title": [
      "測る順番を作る",
      "Make measuring order",
      "สร้างลำดับการวัด"
    ],
    "order.config": [
      "Config の測定者の数（2〜3）・部品の数（5〜10）・回の数（2〜3）を確かめてください。",
      "Check the number of appraisers (2-3), parts (5-10) and trials (2-3) in Config.",
      "โปรดตรวจสอบจำนวนผู้วัด (2-3) จำนวนชิ้นงาน (5-10) และจำนวนครั้ง (2-3) ใน Config"
    ],
    "order.confirm": [
      "測る順番はもう書いてあります。作り直しますか？（今の順番は消えます）",
      "A measuring order is already written. Make a new one? (The current order will be replaced.)",
      "มีลำดับการวัดอยู่แล้ว ต้องการสร้างใหม่หรือไม่ (ลำดับปัจจุบันจะถูกแทนที่)"
    ],
    "order.cancelled": [
      "作り直しをやめました。",
      "Cancelled. The order was not changed.",
      "ยกเลิกแล้ว ลำดับไม่มีการเปลี่ยนแปลง"
    ],
    "order.done": [
      "測る順番を Order に書きました。",
      "The measuring order was written to Order.",
      "เขียนลำดับการวัดลงใน Order แล้ว"
    ],
    "order.seed": [
      "乱数の種",
      "Random seed",
      "ค่าเริ่มต้นการสุ่ม"
    ],
    "order.created": [
      "作った日時",
      "Created at",
      "เวลาที่สร้าง"
    ],
    "order.appraiser": [
      "測定者",
      "Appraiser",
      "ผู้วัด"
    ],
    "order.trial": [
      "回",
      "Trial",
      "ครั้งที่"
    ],
    "order.sequence": [
      "左から順に、この盲検の番号の部品を測る",
      "Measure the parts with these blind numbers, from left to right",
      "วัดชิ้นงานตามหมายเลขปิดตาเหล่านี้ จากซ้ายไปขวา"
    ],
    "order.blind": [
      "盲検の番号",
      "Blind number",
      "หมายเลขปิดตา"
    ],
    "order.part": [
      "部品の番号",
      "Part number",
      "หมายเลขชิ้นงาน"
    ],
    "order.caution": [
      "この対応表は測定者に見せない（値は Input の部品の番号の列に入れる）。",
      "Do not show this map to appraisers (enter values in the Input column of the part number).",
      "อย่าให้ผู้วัดเห็นตารางนี้ (ป้อนค่าในคอลัมน์ของหมายเลขชิ้นงานใน Input)"
    ],
    "pdf.title": [
      "報告の PDF",
      "Report PDF",
      "PDF ของรายงาน"
    ],
    "pdf.link": [
      "Report を A4 横 1 ページの PDF で開く",
      "Open Report as a one-page A4 landscape PDF",
      "เปิด Report เป็น PDF แนวนอน A4 หนึ่งหน้า"
    ],
    "error": [
      "うまくいきませんでした: {error}",
      "Something went wrong: {error}",
      "เกิดข้อผิดพลาด: {error}"
    ]
  },
  "verdicts": [
    "PASS",
    "COND",
    "FAIL"
  ],
  "methods": [
    "ANOVA",
    "AR"
  ],
  "bases": [
    "TV",
    "TOL"
  ],
  "reasonCell": "D10",
  "sizes": {
    "CFG_APPRAISERS": [
      2,
      3
    ],
    "CFG_PARTS": [
      5,
      10
    ],
    "CFG_TRIALS": [
      2,
      3
    ]
  },
  "appraiserNames": [
    "CFG_NAME_A",
    "CFG_NAME_B",
    "CFG_NAME_C"
  ],
  "appraiserLetters": [
    "A",
    "B",
    "C"
  ],
  "ledger": {
    "sheet": "Ledger",
    "columns": [
      "transferred_at",
      "study_date",
      "gauge_id",
      "gauge_name",
      "characteristic",
      "unit",
      "lsl",
      "usl",
      "appraisers",
      "parts",
      "trials",
      "method",
      "basis",
      "ev_pct",
      "av_pct",
      "grr_pct",
      "pv_pct",
      "ndc",
      "grr_tol_pct",
      "grr_pct_ar",
      "grr_pct_anova",
      "verdict",
      "r_out",
      "performed_by",
      "due_date",
      "study_url",
      "study_id"
    ],
    "sources": {
      "transferred_at": "@now",
      "study_date": "CFG_STUDY_DATE",
      "gauge_id": "CFG_GAUGE_ID",
      "gauge_name": "CFG_GAUGE_NAME",
      "characteristic": "CFG_CHAR",
      "unit": "CFG_UNIT",
      "lsl": "CFG_LSL",
      "usl": "CFG_USL",
      "appraisers": "CFG_APPRAISERS",
      "parts": "CFG_PARTS",
      "trials": "CFG_TRIALS",
      "method": "CFG_METHOD",
      "basis": "CFG_BASIS",
      "ev_pct": "R_EV_PCT",
      "av_pct": "R_AV_PCT",
      "grr_pct": "R_GRR_PCT",
      "pv_pct": "R_PV_PCT",
      "ndc": "R_NDC",
      "grr_tol_pct": "R_GRR_TOL_PCT",
      "grr_pct_ar": "R_GRR_PCT_AR",
      "grr_pct_anova": "R_GRR_PCT_ANOVA",
      "verdict": "R_VERDICT",
      "r_out": "R_R_OUT",
      "performed_by": "CFG_PERFORMED_BY",
      "due_date": "R_DUE_DATE",
      "study_url": "@url",
      "study_id": "@id"
    },
    "numberColumns": [
      "lsl",
      "usl",
      "appraisers",
      "parts",
      "trials",
      "ev_pct",
      "av_pct",
      "grr_pct",
      "pv_pct",
      "ndc",
      "grr_tol_pct",
      "grr_pct_ar",
      "grr_pct_anova",
      "r_out"
    ],
    "dateColumns": [
      "transferred_at",
      "study_date",
      "due_date"
    ],
    "textFormatColumns": [
      "gauge_id",
      "gauge_name",
      "characteristic",
      "unit",
      "method",
      "basis",
      "verdict",
      "performed_by",
      "study_url",
      "study_id"
    ],
    "transferNames": [
      "R_VERDICT",
      "CFG_LEDGER_URL"
    ],
    "studyDateSerials": [
      36526,
      73415
    ],
    "studyDateYears": [
      2000,
      2100
    ],
    "firstRow": 2,
    "maxRows": 1000,
    "warnRows": 950,
    "idColumn": 27
  },
  "order": {
    "seedRow": 6,
    "headerRow": 8,
    "firstSequenceRow": 9,
    "mapHeaderRow": 19,
    "firstMapRow": 20,
    "firstColumn": 1,
    "lastColumn": 12,
    "lastRow": 29,
    "blindMin": 100,
    "blindMax": 999
  },
  "orderLabels": [
    [
      6,
      1,
      "order.seed"
    ],
    [
      6,
      3,
      "order.created"
    ],
    [
      8,
      1,
      "order.appraiser"
    ],
    [
      8,
      2,
      "order.trial"
    ],
    [
      8,
      3,
      "order.sequence"
    ],
    [
      19,
      1,
      "order.blind"
    ],
    [
      19,
      2,
      "order.part"
    ],
    [
      19,
      3,
      "order.caution"
    ]
  ],
  "pdf": "https://docs.google.com/spreadsheets/d/{id}/export?format=pdf&gid={gid}&range=A1%3AL68&size=A4&portrait=false&scale=4&fzr=false&gridlines=false&top_margin=0.3&bottom_margin=0.3&left_margin=0.25&right_margin=0.25"
};

if (typeof module !== 'undefined') {
  module.exports = GRR_CONSTANTS;
}
