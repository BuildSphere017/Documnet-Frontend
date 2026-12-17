import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { AnswerText } from "@/components/ai/AnswerText"
import { splitBold } from "@/components/ai/answerFormat"
import type { AiCitation } from "@/services/ai.service"

describe("splitBold", () => {
  it("splits **bold** runs from plain text", () => {
    expect(splitBold("- **Strength:** 35% in 30 min")).toEqual([
      { text: "- ", bold: false },
      { text: "Strength:", bold: true },
      { text: " 35% in 30 min", bold: false },
    ])
  })

  it("leaves an unclosed marker as plain text (streaming)", () => {
    expect(splitBold("**Packag")).toEqual([{ text: "**Packag", bold: false }])
  })

  it("does not join markers across lines", () => {
    expect(splitBold("a ** b\nc ** d")).toEqual([{ text: "a ** b\nc ** d", bold: false }])
  })
})

describe("AnswerText", () => {
  it("renders bold without asterisks and keeps citation chips inside bold", () => {
    const citation = { ref: 1, title: "MAK_PREMIX_TDS" } as AiCitation
    const { container } = render(
      <AnswerText
        text={"**Bonding Strength [1]:** 25 kg/cm²"}
        citations={[citation]}
        onOpenCitation={vi.fn()}
      />,
    )
    expect(container.textContent).not.toContain("**")
    const strong = container.querySelector("strong")
    expect(strong?.textContent).toContain("Bonding Strength")
    expect(screen.getByRole("button", { name: /Source 1/ })).toBeInTheDocument()
  })

  it("never renders HTML from the answer", () => {
    const { container } = render(
      <AnswerText text={"**<img src=x onerror=alert(1)>**"} citations={[]} onOpenCitation={vi.fn()} />,
    )
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("<img")
  })
})
