/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { IntlProvider } from 'react-intl';

import DetailsTimeSeries from '../DetailsTimeSeries';

const baseDataset = (overrides = {}) => ({
    pk: 42,
    resource_type: 'dataset',
    perms: ['view_resourcebase', 'change_resourcebase'],
    attribute_set: [
        { pk: 1, attribute: 'title', attribute_type: 'xsd:string' },
        { pk: 2, attribute: 'start_date', attribute_type: 'xsd:dateTime' }
    ],
    timeseries: { supports_time: true, enabled: false },
    ...overrides
});

const renderTimeSeries = (props) => {
    act(() => {
        ReactDOM.render(
            <IntlProvider locale="en" messages={{}}>
                <DetailsTimeSeries {...props} />
            </IntlProvider>,
            document.getElementById('container')
        );
    });
};

describe('DetailsTimeSeries component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('should render nothing when user lacks edit permission, resource is not dataset, or time is unsupported', () => {
        renderTimeSeries({
            resource: baseDataset({ perms: ['view_resourcebase'] }),
            timeseriesLoading: false
        });
        expect(document.querySelector('.gn-details-time-series')).toBeFalsy();

        renderTimeSeries({
            resource: baseDataset({ resource_type: 'map' }),
            timeseriesLoading: false
        });
        expect(document.querySelector('.gn-details-time-series')).toBeFalsy();

        renderTimeSeries({
            resource: baseDataset({ timeseries: { supports_time: false } }),
            timeseriesLoading: false
        });
        expect(document.querySelector('.gn-details-time-series')).toBeFalsy();

        const calls = [];
        renderTimeSeries({
            resource: baseDataset({ attribute_set: [{ pk: 1, attribute: 'name', attribute_type: 'xsd:string' }], timeseries: undefined }),
            timeseriesLoading: false,
            onRequestTimeSeries: (pk) => calls.push(pk)
        });
        expect(calls).toEqual([]);
        expect(document.querySelector('.gn-details-time-series')).toBeFalsy();
    });

    it('should request timeseries lazily once when not loaded and show spinner while loading', () => {
        const calls = [];
        renderTimeSeries({
            resource: baseDataset({ timeseries: undefined }),
            timeseriesLoading: false,
            onRequestTimeSeries: (pk) => calls.push(pk)
        });
        expect(calls).toEqual([42]);

        renderTimeSeries({
            resource: baseDataset({ timeseries: undefined }),
            timeseriesLoading: true,
            onRequestTimeSeries: (pk) => calls.push(pk)
        });
        expect(calls).toEqual([42]);
        expect(document.querySelector('.gn-details-time-series')).toBeTruthy();
        expect(document.querySelector('input[type="checkbox"]')).toBeFalsy();

        // failed load sets timeseries to null and does not re-fetch
        renderTimeSeries({
            resource: baseDataset({ timeseries: null }),
            timeseriesLoading: false,
            onRequestTimeSeries: (pk) => calls.push(pk)
        });
        expect(calls).toEqual([42]);
        expect(document.querySelector('.gn-details-time-series')).toBeFalsy();
    });

    it('should validate attribute selection when enabling time series and clear properties when disabling', () => {
        const changes = [];
        renderTimeSeries({
            resource: baseDataset(),
            timeseriesLoading: false,
            onChange: (payload, key) => changes.push({ payload, key })
        });

        const checkbox = document.querySelector('input[type="checkbox"]');
        act(() => {
            Simulate.change(checkbox, { target: { checked: true } });
        });
        expect(changes.length).toBe(0);
        expect(document.querySelector('.help-block')).toBeTruthy();

        const attrInput = document.querySelector('.Select-input input');
        act(() => {
            Simulate.focus(attrInput);
            Simulate.keyDown(attrInput, { key: 'ArrowDown', keyCode: 40 });
        });
        const firstOption = document.querySelector('.Select-option');
        expect(firstOption).toBeTruthy();
        act(() => {
            Simulate.mouseDown(firstOption);
        });

        expect(document.querySelector('.help-block')).toBeFalsy();
        expect(changes[0]).toEqual({
            key: 'timeseries',
            payload: {
                timeseries: {
                    supports_time: true,
                    enabled: true,
                    presentation: 'LIST',
                    attribute: 2
                }
            }
        });

        act(() => {
            Simulate.change(document.querySelector('input[type="checkbox"]'), { target: { checked: false } });
        });
        expect(changes[1]).toEqual({
            key: 'timeseries',
            payload: {
                timeseries: {
                    supports_time: true,
                    enabled: false
                }
            }
        });
    });

    it('should render precision fields when presentation is not LIST and emit updated values', () => {
        const changes = [];
        renderTimeSeries({
            resource: baseDataset({
                timeseries: {
                    supports_time: true,
                    enabled: true,
                    attribute: 2,
                    presentation: 'DISCRETE_INTERVAL',
                    precision_value: 5,
                    precision_step: 'minutes'
                }
            }),
            timeseriesLoading: false,
            onChange: (payload) => changes.push(payload)
        });

        const numberInput = document.querySelector('input[type="number"]');
        expect(numberInput).toBeTruthy();
        expect(numberInput.value).toBe('5');

        act(() => {
            Simulate.change(numberInput, { target: { value: '15' } });
        });
        expect(changes[0].timeseries.precision_value).toBe(15);
    });
});
