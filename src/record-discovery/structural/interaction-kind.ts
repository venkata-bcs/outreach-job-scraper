import {
    isTag,
    type Element,
} from 'domhandler';

import type {
    RecordFieldInteraction,
} from '../contracts/record-discovery.js';


const CONTROL_TAGS =
    new Set([
        'button',
        'input',
        'select',
        'textarea',
        'option',
    ]);


/**
 * Classifies how visible evidence participates
 * in the document.
 *
 * This uses only standard HTML element semantics.
 *
 * No class names, IDs, domains, URLs,
 * business vocabulary or website-specific
 * selectors participate.
 */
export function classifyElementInteraction(
    root:
        Element,

    target:
        Element,
): RecordFieldInteraction {

    let current:
        Element | null =
        target;


    let sawLink =
        false;


    let reachedRoot =
        false;


    while (
        current !== null
    ) {

        const tag =
            current.name
                .toLowerCase();


        if (
            CONTROL_TAGS.has(
                tag,
            )
        ) {

            return 'CONTROL';
        }


        if (
            tag === 'a'
        ) {

            sawLink =
                true;
        }


        if (
            current === root
        ) {

            reachedRoot =
                true;

            break;
        }


        const parentNode:
            Element['parent'] =
            current.parent;


        current =
            parentNode !== null
            && isTag(
                parentNode,
            )
                ? parentNode
                : null;
    }


    if (
        !reachedRoot
    ) {

        throw new Error(
            'Target element is not inside the supplied root.',
        );
    }


    return sawLink
        ? 'LINK'
        : 'CONTENT';
}