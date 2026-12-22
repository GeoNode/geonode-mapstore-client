/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React, { useState, useEffect, useMemo } from 'react';
import PropTypes from "prop-types";
import isNil from 'lodash/isNil';
import isEmpty from 'lodash/isEmpty';
import omit from 'lodash/omit';
import { Checkbox, FormGroup, ControlLabel, FormControl, HelpBlock } from 'react-bootstrap';
import Select from 'react-select';

import Message from '@mapstore/framework/components/I18N/Message';
import HTML from '@mapstore/framework/components/I18N/HTML';
import { getMessageById } from '@mapstore/framework/utils/LocaleUtils';
import InfoPopover from '@mapstore/framework/components/widgets/widget/InfoPopover';

import { TIME_SERIES_PROPERTIES, TIME_ATTRIBUTE_TYPES, TIME_PRECISION_STEPS, ResourceTypes, resourceHasPermission } from '@js/utils/ResourceUtils';
import FlexBox from '@mapstore/framework/components/layout/FlexBox';
import Text from '@mapstore/framework/components/layout/Text';
import Spinner from '@mapstore/framework/components/layout/Spinner';

const TimeSeriesSettings = ({ resource, onChange, timeseriesLoading, onRequestTimeSeries }, context) => {
    const timeAttributes = useMemo(
        () => (resource?.attribute_set ?? [])
            .filter((attribute) => TIME_ATTRIBUTE_TYPES.includes(attribute.attribute_type))
            .map((attribute)=> ({value: attribute.pk, label: attribute.attribute})),
        [resource?.attribute_set]
    );
    const canChangeResourcebase = resourceHasPermission(resource, 'change_resourcebase');

    const [timeseries, setTimeSeries] = useState(resource?.timeseries);
    const [error, setError] = useState();

    useEffect(() => {
        setTimeSeries(resource?.timeseries);
    }, [resource?.timeseries]);

    useEffect(() => {
        // Fetch lazily on Data tab mount. The backend returns supports_time from DB without touching GeoServer.
        if (resource?.pk && resource?.resource_type === ResourceTypes.DATASET && canChangeResourcebase && resource?.timeseries === undefined && !timeseriesLoading && !isEmpty(timeAttributes)) {
            onRequestTimeSeries?.(resource.pk);
        }
    }, [resource?.pk, resource?.resource_type, canChangeResourcebase, resource?.timeseries, timeseriesLoading, timeAttributes, onRequestTimeSeries]);

    if (!canChangeResourcebase || resource?.resource_type !== ResourceTypes.DATASET || isEmpty(timeAttributes)) return null;
    // supports_time: GeoNode capability flag (vector + date attribute). Hide section when unsupported.
    if (!timeseriesLoading && !timeseries?.supports_time) return null;

    const onChangeTimeSettings = (key, value) => {
        const _timeseries = key === "enabled" && !value
            // drop all time series properties when enabled is `false`
            ? { ...omit(timeseries, TIME_SERIES_PROPERTIES), enabled: false }
            : {
                ...timeseries,
                [key]: value,
                ...(key === "presentation"
                    ? value === "LIST"
                        // reset precision field when presentation is LIST
                        ? {precision_value: undefined, precision_step: undefined}
                        : {precision_value: null, precision_step: "seconds"} : undefined
                ),
                ...(key === "enabled" && value ? { presentation: "LIST" } : undefined)
            };
        const isFormInValid = _timeseries.enabled ? isNil(_timeseries.attribute) && isNil(_timeseries.end_attribute) : false;
        setTimeSeries(_timeseries);
        setError(isFormInValid);
        if (!isFormInValid) {
            // update resource when timeseries is changed and valid
            onChange({timeseries: _timeseries}, "timeseries");
        }
    };

    const attributeFields = ['attribute', 'end_attribute'];
    // enabled: GeoServer's actual time-dimension state (distinct from supports_time capability).
    const enabled = !!timeseries?.enabled;
    return (
        <FlexBox className="gn-details-time-series" column gap="sm">
            <FlexBox component={Text} strong gap="xs" centerChildrenVertically>
                <Message msgId={"gnviewer.timeSeriesSetting.title"} />
                <InfoPopover
                    glyph="info-sign"
                    placement="right"
                    title={<Message msgId="gnviewer.timeSeriesSetting.additionalHelp" />}
                    popoverStyle={{ maxWidth: 500 }}
                    text={<HTML msgId="gnviewer.timeSeriesSetting.helpText"/>}
                />
                {timeseriesLoading && <Spinner />}
            </FlexBox>
            {!timeseriesLoading && <>
                <Text fontSize="sm">
                    <Checkbox
                        style={{ margin: 0 }}
                        checked={enabled}
                        onChange={(event) => onChangeTimeSettings('enabled', !!event.target.checked)}
                    >
                        <Message msgId={"gnviewer.timeSeriesSetting.hasTime"}/>
                    </Checkbox>
                </Text>
                {enabled && <>
                    <FlexBox gap="sm">
                        {attributeFields.map((attributeField, index) => (
                            <FlexBox.Fill key={attributeField} component={Text} fontSize="sm" >
                                <FormGroup  validationState={error ? "error" : null}>
                                    <ControlLabel><Message msgId={`gnviewer.timeSeriesSetting.${attributeField}`} /></ControlLabel>
                                    <Select
                                        fullWidth={false}
                                        clearable={false}
                                        key={`time-attribute-${index}`}
                                        options={timeAttributes}
                                        value={timeseries[attributeField]}
                                        onChange={({ value } = {}) => onChangeTimeSettings(attributeField, value)}
                                    />
                                    {error && <HelpBlock><Message msgId="gnviewer.timeSeriesSetting.helpTextAttribute"/></HelpBlock>}
                                </FormGroup>
                            </FlexBox.Fill>)
                        )}
                    </FlexBox>
                    <Text fontSize="sm">
                        <FormGroup>
                            <ControlLabel><Message msgId="gnviewer.timeSeriesSetting.presentation" /></ControlLabel>
                            <Select
                                fullWidth={false}
                                clearable={false}
                                key="presentation-dropdown"
                                options={[
                                    {value: "LIST", label: getMessageById(context.messages, "gnviewer.timeSeriesSetting.list") },
                                    {value: "DISCRETE_INTERVAL", label: getMessageById(context.messages, "gnviewer.timeSeriesSetting.discreteInterval") },
                                    {value: "CONTINUOUS_INTERVAL", label: getMessageById(context.messages, "gnviewer.timeSeriesSetting.continuousInterval") }
                                ]}
                                value={timeseries.presentation}
                                onChange={({ value } = {}) => onChangeTimeSettings("presentation", value)}
                            />
                        </FormGroup>
                    </Text>
                    {timeseries?.presentation && timeseries?.presentation !== "LIST" && <FlexBox gap="sm">
                        <FlexBox.Fill component={Text} fontSize="sm">
                            <FormGroup>
                                <ControlLabel><Message msgId="gnviewer.timeSeriesSetting.precisionValue" /></ControlLabel>
                                <FormControl
                                    type="number"
                                    value={timeseries.precision_value}
                                    onChange={(event) => {
                                        let value = event.target.value;
                                        value = value ? Number(value) : null;
                                        onChangeTimeSettings("precision_value", value);
                                    }} />
                            </FormGroup>
                        </FlexBox.Fill>
                        <FlexBox.Fill component={Text} fontSize="sm">
                            <FormGroup>
                                <ControlLabel><Message msgId="gnviewer.timeSeriesSetting.precisionStep" /></ControlLabel>
                                <Select
                                    fullWidth={false}
                                    clearable={false}
                                    key="precision-step-dropdown"
                                    options={TIME_PRECISION_STEPS.map(precisionStep=> (
                                        {value: precisionStep, label: getMessageById(context.messages, `gnviewer.timeSeriesSetting.${precisionStep}`) }
                                    ))}
                                    value={timeseries.precision_step}
                                    onChange={({ value } = {}) => onChangeTimeSettings("precision_step", value)}
                                />
                            </FormGroup>
                        </FlexBox.Fill>
                    </FlexBox>}
                </>}
            </>}
        </FlexBox>
    );
};

TimeSeriesSettings.contextTypes = {
    messages: PropTypes.object
};

export default TimeSeriesSettings;
