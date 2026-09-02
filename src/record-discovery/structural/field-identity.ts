function normalizeWhitespace(
    value:
        string,
): string {

    return value
        .replace(
            /\s+/gu,
            ' ',
        )
        .trim();
}


/**
 * Creates a conservative deterministic identity
 * from an observed page label.
 *
 * This does NOT interpret what the label means.
 *
 * No domains, vocabularies, field dictionaries,
 * selectors or website knowledge are involved.
 */
export function normalizeFieldLabelIdentity(
    label:
        string,
): string {

    const normalized =
        normalizeWhitespace(
            label.normalize(
                'NFKC',
            ),
        )
            .toLowerCase()

            /**
             * Normalize spacing around common
             * structural punctuation.
             *
             * Examples:
             *
             * A / B  -> a/b
             * X ( Y ) -> x(y)
             */
            .replace(
                /\s*([:/,;()[\]{}])\s*/gu,
                '$1',
            )

            /**
             * A trailing colon/semicolon often
             * visually separates a label from
             * its value.
             *
             * We remove only this conservative
             * terminal separator.
             */
            .replace(
                /[:;]+$/gu,
                '',
            )
            .trim();


    if (
        normalized.length === 0
    ) {

        throw new Error(
            'Cannot create field identity from an empty label.',
        );
    }


    return normalized;
}


export function createKeyValueFieldKey(
    label:
        string,
): string {

    return (
        `kv-label:${
            normalizeFieldLabelIdentity(
                label,
            )
        }`
    );
}