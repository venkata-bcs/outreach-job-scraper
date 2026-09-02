import {
    isTag,
    type Element,
} from 'domhandler';


function createSegment(
    element:
        Element,
): string {

    const tag =
        element.name
            .toLowerCase();


const parentNode:
    Element['parent'] =
    element.parent;


if (
    parentNode === null
) {

    return tag;
}


const sameTagSiblings =
    parentNode.children
            .filter(
                isTag,
            )
            .filter(
                sibling =>
                    sibling.name
                        .toLowerCase()
                    === tag,
            );


    const index =
        sameTagSiblings
            .indexOf(
                element,
            )
        + 1;


    return (
        `${tag}:nth-of-type(${index})`
    );
}


export function createElementPath(
    element:
        Element,
): string {

    const segments:
        string[] =
        [];


    let current:
        Element | null =
        element;


    while (
        current !== null
    ) {

        segments.unshift(
            createSegment(
                current,
            ),
        );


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


    return segments.join(
        ' > ',
    );
}


export function createRelativeElementPath(
    root:
        Element,

    target:
        Element,
): string {

    if (
        root === target
    ) {

        return ':scope';
    }


    const segments:
        string[] =
        [];


    let current:
        Element | null =
        target;


    while (
        current !== null
        && current !== root
    ) {

        segments.unshift(
            createSegment(
                current,
            ),
        );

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
        current !== root
    ) {

        throw new Error(
            'Target element is not inside the supplied root.',
        );
    }


    return segments.join(
        ' > ',
    );
}