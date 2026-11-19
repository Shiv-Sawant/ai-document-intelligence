import type { ReactNode } from "react"
import type { Source } from "../api/qa";

interface CitationTextProps {
    children: ReactNode;
    sources: Source[];
    onSourceClick: (source: Source) => void
}

const citationPattern = /(\[Source\s+\d+(?:\s*,\s*Source\s+\d+)*\])/g;


const CitationText = ({ children, sources, onSourceClick }: CitationTextProps) => {
    if (typeof children !== 'string') return <>{children}</>

    const parts = children.split(citationPattern)

    return (
        <>
            {parts.map((part, index) => {
                const match = part.match(
                    /^\[Source\s+(\d+)\]$/
                );

                if (!match) {
                    return <span key={index}>{part}</span>;
                }

                const source = sources.find(
                    (item) => item.source_number === Number(match[1])
                );

                if (!source) return <span key={index}>{part}</span>;

                return (
                    <button
                        key={index}
                        type="button"
                        onClick={() => onSourceClick(source)}
                        className="mx-1 rounded bg-blue-500/10 px-1.5 py-0.5 text-blue-400 hover:bg-blue-500/20"
                    >
                        {part}
                    </button>
                );
            })}
        </>
    )
}

export default CitationText
