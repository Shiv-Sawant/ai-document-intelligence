
import {
    Children,
    cloneElement,
    isValidElement,
    type ReactElement,
    type ReactNode,
} from "react";

import type { Source } from "../api/qa";

interface CitationTextProps {
    children: ReactNode;
    sources: Source[];
    onSourceClick: (source: Source) => void;
}

const citationPattern =
    /\[Source\s+\d+(?:\s*,\s*(?:Source\s+)?\d+)*\]/gi;

function renderCitations(
    node: ReactNode,
    sources: Source[],
    onSourceClick: (source: Source) => void
): ReactNode {
    if (typeof node === "string") {
        const parts = node.split(/(\[Source\s+\d+(?:\s*,\s*(?:Source\s+)?\d+)*\])/gi);

        return parts.map((part, index) => {
            if (!citationPattern.test(part)) {
                citationPattern.lastIndex = 0;
                return part;
            }

            citationPattern.lastIndex = 0;

            const numbers = [...part.matchAll(/\d+/g)].map(
                (match) => Number(match[0])
            );

            return (
                <span key={index} className="inline-flex flex-wrap gap-1">
                    {numbers.map((number) => {
                        const source = sources.find(
                            (item) => item.source_number === number
                        );

                        if (!source) {
                            return (
                                <span key={number} className="text-red-400">
                                    [Source {number}]
                                </span>
                            );
                        }

                        return (
                            <button
                                key={number}
                                type="button"
                                onClick={() => onSourceClick(source)}
                                className="rounded bg-blue-500/10 px-1.5 py-0.5 text-xs font-medium text-blue-400 hover:bg-blue-500/20 focus-visible:outline-2 focus-visible:outline-blue-400"
                                aria-label={`Open source ${number}, ${source.filename}, page ${source.page_number}`}
                            >
                                Source {number}
                            </button>
                        );
                    })}
                </span>
            );
        });
    }

    if (Array.isArray(node)) {
        return Children.map(node, (child) =>
            renderCitations(child, sources, onSourceClick)
        );
    }

    if (isValidElement<{ children?: ReactNode }>(node)) {
        const element = node as ReactElement<{
            children?: ReactNode;
        }>;

        if (element.props.children === undefined) {
            return element;
        }

        return cloneElement(element, {
            children: renderCitations(
                element.props.children,
                sources,
                onSourceClick
            ),
        });
    }

    return node;
}

export default function CitationText({
    children,
    sources,
    onSourceClick,
}: CitationTextProps) {
    return (
        <>
            {renderCitations(children, sources, onSourceClick)}
        </>
    );
}
