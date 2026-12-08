import type { ResolvedBlock } from "@/lib/template-engine";
import { cn } from "@/lib/utils";

export interface LineItemsBlockProps {
  block: Extract<ResolvedBlock, { kind: "lineItems" }>;
}

/**
 * The items table (description, quantity, unit price, amount), or the
 * value's lines when it is plain text. It never recalculates amounts the
 * author typed.
 */
export const LineItemsBlock = ({ block }: LineItemsBlockProps) => (
  <div
    className={cn(
      block.isHighlighted && "-mx-2 rounded-sm bg-golden-harvest/40 px-2 pb-2",
    )}
  >
    <section className="document-items mt-6 text-xs sm:text-sm">
      {"rows" in block.content ? (
        <>
          {/* A heading, not a <caption>: html-to-image pins the table height, and a caption inside it stretches every row in the PDF. */}
          <h3 className="mb-3 font-title font-bold">{block.heading}</h3>
          <table
            aria-label={block.heading}
            className="w-full table-fixed border-collapse text-left"
          >
            <thead>
              <tr className="border-b border-steel-mist">
                <th className="w-1/2 py-2">Description</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Unit price</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {block.content.rows.map((row, index) => (
                <tr
                  className="border-b border-steel-mist align-top"
                  key={index}
                >
                  <td className="whitespace-pre-line break-words py-3 pr-3">
                    {row.description}
                  </td>
                  <td className="break-words py-3 text-right">
                    {row.quantity}
                  </td>
                  <td className="break-words py-3 text-right">{row.price}</td>
                  <td className="break-words py-3 text-right">{row.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <div>
          <h3 className="mb-3 font-title font-bold">{block.heading}</h3>
          <ul className="space-y-2">
            {block.content.lines.map((line, index) => (
              <li
                className="whitespace-pre-line break-words border-b border-steel-mist py-2"
                key={index}
              >
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  </div>
);

export default LineItemsBlock;
