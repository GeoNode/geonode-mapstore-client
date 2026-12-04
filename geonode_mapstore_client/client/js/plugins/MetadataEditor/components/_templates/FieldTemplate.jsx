/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from "react";
import {
    ADDITIONAL_PROPERTY_FLAG,
    getTemplate,
    getUiOptions
} from '@rjsf/utils';

function FieldTemplate(props) {
    const { id, classNames, style, schema, label, children, errors, help, description, hidden, required, displayLabel, registry, uiSchema, formContext } = props;
    const uiOptions = getUiOptions(uiSchema);
    const WrapIfAdditionalTemplate = getTemplate(
        'WrapIfAdditionalTemplate',
        registry,
        uiOptions
    );
    if (hidden) {
        return <div className="hidden">{children}</div>;
    }
    const field = (
        <>
            {displayLabel &&
                <label className={`control-label${formContext?.capitalizeTitle ? ' capitalize' : ''}`} htmlFor={id} {...{ 'data-ms-id': `${id}-label` }}>
                    {label}
                    {required && <span className="required">{' '}*</span>}
                    {description ? <>{' '}{description}</> : null}
                </label>}
            {children}
            {errors}
            {help}
        </>
    );
    // WrapIfAdditionalTemplate drops unknown props, so the plain wrapper is rendered here to get the data-ms-id
    if (!(ADDITIONAL_PROPERTY_FLAG in schema)) {
        return (
            <div className={classNames} style={style} data-ms-id={`${id}-wrapper`}>
                {field}
            </div>
        );
    }
    return (
        <WrapIfAdditionalTemplate {...props}>
            {field}
        </WrapIfAdditionalTemplate>
    );
}

export default FieldTemplate;
