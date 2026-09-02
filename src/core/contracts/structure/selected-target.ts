/**
 * Final deterministic output produced by the
 * checkbox UI.
 *
 * The scraper does not need to understand the tree.
 * It later receives explicit selected targets.
 */
export type SelectedTarget = {

    nodeId:
        string;

    label:
        string;

    url:
        string;
};