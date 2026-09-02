import {
    chromium,
} from 'playwright';


interface DiagnosticOrdinal {

    ordinal:
        number;

    wrapperTag:
        string;

    actionTag:
        string | null;

    href:
        string | null;

    resolvedHref:
        string | null;

    sameAsCurrent:
        boolean;

    ariaCurrent:
        string | null;

    disabled:
        boolean;

    actionCount:
        number;
}


interface DiagnosticGroup {

    parentPath:
        string;

    ordinals:
        DiagnosticOrdinal[];
}


async function main() {

    const url =
        process.argv[2];


    if (
        typeof url !== 'string'
        || url.trim().length === 0
    ) {

        throw new Error(
            'Provide a URL as the first argument.',
        );
    }


    const browser =
        await chromium.launch({
            headless:
                true,
        });


    try {

        const page =
            await browser.newPage();


        await page.goto(
            url,
            {
                waitUntil:
                    'domcontentloaded',

                timeout:
                    60_000,
            },
        );


        await page.waitForTimeout(
            3_000,
        );


        const currentUrl =
            page.url();


        /**
         * IMPORTANT:
         *
         * Use raw browser-side JavaScript instead of
         * passing a TypeScript callback to page.evaluate().
         *
         * This prevents tsx/esbuild helpers such as
         * "__name" from leaking into the browser context.
         */
        const browserScript =
            `
            (() => {

                const current =
                    ${JSON.stringify(currentUrl)};


                function normalize(value) {

                    return value
                        .normalize('NFKC')
                        .replace(/\\s+/gu, ' ')
                        .trim();
                }


                function parseOrdinal(value) {

                    const normalized =
                        normalize(value);


                    if (
                        !/^[0-9]+$/u.test(
                            normalized
                        )
                    ) {

                        return null;
                    }


                    const number =
                        Number(normalized);


                    if (
                        !Number.isSafeInteger(number)
                        || number < 1
                    ) {

                        return null;
                    }


                    return number;
                }


                function resolveHref(href) {

                    try {

                        return new URL(
                            href,
                            current
                        ).href;

                    } catch {

                        return null;
                    }
                }


                function getElementPath(element) {

                    const segments =
                        [];


                    let currentElement =
                        element;


                    while (
                        currentElement !== null
                    ) {

                        const tag =
                            currentElement
                                .tagName
                                .toLowerCase();


                        const parent =
                            currentElement
                                .parentElement;


                        if (
                            parent === null
                        ) {

                            segments.push(
                                tag
                                + ':nth-of-type(1)'
                            );

                            break;
                        }


                        const sameTag =
                            Array
                                .from(
                                    parent.children
                                )
                                .filter(
                                    child =>
                                        child
                                            .tagName
                                            .toLowerCase()
                                        === tag
                                );


                        const index =
                            sameTag.indexOf(
                                currentElement
                            )
                            + 1;


                        segments.push(
                            tag
                            + ':nth-of-type('
                            + index
                            + ')'
                        );


                        currentElement =
                            parent;
                    }


                    return segments
                        .reverse()
                        .join(
                            ' > '
                        );
                }


                const results =
                    [];


                const parents =
                    Array.from(
                        document.querySelectorAll(
                            'body *'
                        )
                    );


                for (
                    const parent
                    of parents
                ) {

                    const children =
                        Array.from(
                            parent.children
                        );


                    if (
                        children.length < 3
                    ) {

                        continue;
                    }


                    const ordinalChildren =
                        [];


                    for (
                        const child
                        of children
                    ) {

                        const ordinal =
                            parseOrdinal(
                                child.textContent
                                || ''
                            );


                        if (
                            ordinal === null
                        ) {

                            continue;
                        }


                        const actions =
                            [];


                        if (
                            child.matches(
                                'a[href], button'
                            )
                        ) {

                            actions.push(
                                child
                            );
                        }


                        for (
                            const descendant
                            of child.querySelectorAll(
                                'a[href], button'
                            )
                        ) {

                            actions.push(
                                descendant
                            );
                        }


                        const uniqueActions =
                            Array.from(
                                new Set(
                                    actions
                                )
                            );


                        const action =
                            uniqueActions.length
                            === 1
                                ? uniqueActions[0]
                                : null;


                        let href =
                            null;


                        let resolvedHref =
                            null;


                        if (
                            action instanceof
                            HTMLAnchorElement
                        ) {

                            href =
                                action.getAttribute(
                                    'href'
                                );


                            if (
                                href !== null
                            ) {

                                resolvedHref =
                                    resolveHref(
                                        href
                                    );
                            }
                        }


                        const ariaCurrent =
                            child.getAttribute(
                                'aria-current'
                            )
                            || (
                                action !== null
                                    ? action.getAttribute(
                                        'aria-current'
                                    )
                                    : null
                            );


                        let disabled =
                            false;


                        if (
                            action instanceof
                            HTMLButtonElement
                        ) {

                            disabled =
                                action.disabled;

                        } else if (
                            action !== null
                        ) {

                            disabled =
                                action.getAttribute(
                                    'aria-disabled'
                                )
                                === 'true';
                        }


                        ordinalChildren.push({
                            ordinal,

                            wrapperTag:
                                child
                                    .tagName
                                    .toLowerCase(),

                            actionTag:
                                action !== null
                                    ? action
                                        .tagName
                                        .toLowerCase()
                                    : null,

                            href,

                            resolvedHref,

                            sameAsCurrent:
                                resolvedHref
                                === current,

                            ariaCurrent,

                            disabled,

                            actionCount:
                                uniqueActions.length,
                        });
                    }


                    if (
                        ordinalChildren.length < 3
                    ) {

                        continue;
                    }


                    results.push({
                        parentPath:
                            getElementPath(
                                parent
                            ),

                        ordinals:
                            ordinalChildren,
                    });
                }


                return results;

            })()
            `;


        const groups =
            await page.evaluate(
                browserScript,
            ) as DiagnosticGroup[];


        console.log(
            '\n==============================',
        );

        console.log(
            'ORDINAL CONTINUATION DIAGNOSTIC',
        );

        console.log(
            '==============================\n',
        );


        console.log(
            `Current URL: ${currentUrl}`,
        );

        console.log(
            `Ordinal groups: ${groups.length}`,
        );


        groups.forEach(
            (
                group,
                index,
            ) => {

                console.log(
                    `\nGroup ${index + 1}`,
                );


                console.log(
                    `parentPath: ${group.parentPath}`,
                );


                console.table(
                    group.ordinals.map(
                        item => ({
                            ordinal:
                                item.ordinal,

                            wrapperTag:
                                item.wrapperTag,

                            actionTag:
                                item.actionTag
                                ?? '',

                            href:
                                item.href
                                ?? '',

                            resolvedHref:
                                item.resolvedHref
                                ?? '',

                            sameAsCurrent:
                                item.sameAsCurrent,

                            ariaCurrent:
                                item.ariaCurrent
                                ?? '',

                            disabled:
                                item.disabled,

                            actionCount:
                                item.actionCount,
                        }),
                    ),
                );
            },
        );


    } finally {

        await browser.close();
    }
}


main()
    .catch(
        error => {

            console.error(
                error,
            );

            process.exitCode =
                1;
        },
    );