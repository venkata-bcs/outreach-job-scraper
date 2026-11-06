import type { CollectionCandidate } from '../record-discovery/contracts/record-discovery.js';


export type TargetRecordRow = {

    recordId:
        string;

    /**
     * technical fieldKey -> REAL value(s)
     * from this exact record.
     *
     * These are NOT representativeValues.
     */
    values:
        Readonly<
            Record<
                string,
                string
            >
        >;
};


export function buildTargetRecordRows(
    collection:
        CollectionCandidate,
): TargetRecordRow[] {

    return collection.records.map(
        record => {

            const grouped =
                new Map<
                    string,
                    string[]
                >();


            for (
                const field
                of record.fields
            ) {

                if (
                    field.interaction
                    === 'CONTROL'
                ) {
                    continue;
                }


                const value =
                    field.value
                        .replace(
                            /\s+/gu,
                            ' ',
                        )
                        .trim();


                if (
                    value.length
                    === 0
                ) {
                    continue;
                }


                const existing =
                    grouped.get(
                        field.fieldKey,
                    );


                if (
                    existing
                    === undefined
                ) {

                    grouped.set(
                        field.fieldKey,
                        [
                            value,
                        ],
                    );

                } else if (
                    !existing.includes(
                        value,
                    )
                ) {

                    existing.push(
                        value,
                    );
                }
            }


            return {

                recordId:
                    record.recordId,

                values:
                    Object.fromEntries(
                        [
                            ...grouped.entries(),
                        ]
                            .map(
                                (
                                    [
                                        fieldKey,
                                        values,
                                    ],
                                ) => [
                                    fieldKey,
                                    values.join(
                                        ' | ',
                                    ),
                                ],
                            ),
                    ),
            };
        },
    );
}
