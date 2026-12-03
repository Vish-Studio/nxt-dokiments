import { missingFieldClassName } from "../render-context";

export interface MarkedTextProps {
  /** Wrap the text in the "not filled in" highlight. */
  isHighlighted: boolean;
  text: string;
}

/** A field's printed text, highlighted when the author still has to fill it in. */
export const MarkedText = ({ isHighlighted, text }: MarkedTextProps) =>
  isHighlighted ? <mark className={missingFieldClassName}>{text}</mark> : text;

export default MarkedText;
