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
import { IntlProvider } from 'react-intl';

import DetailsData from '../DetailsData';

const renderWithIntl = (ui) => {
    ReactDOM.render(
        <IntlProvider locale="en" messages={{}}>
            {ui}
        </IntlProvider>,
        document.getElementById('container')
    );
};

describe('DetailsData component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('should render attribute table rows with N/A fallback for missing label and description', () => {
        const fields = [
            { pk: 1, attribute: 'name', attribute_label: 'Name', description: 'Feature name' },
            { pk: 2, attribute: 'geom', attribute_label: '', description: null }
        ];
        renderWithIntl(<DetailsData fields={fields} resource={{}} />);

        const headers = [...document.querySelectorAll('.gn-details-data-table thead th')].map(el => el.textContent);
        expect(headers).toEqual(['Name', 'Label', 'Description']);

        const rows = [...document.querySelectorAll('.gn-details-data-table tbody tr')].map(
            tr => [...tr.querySelectorAll('td')].map(td => td.textContent)
        );
        expect(rows).toEqual([
            ['name', 'Name', 'Feature name'],
            ['geom', 'N/A', 'N/A']
        ]);
        expect(document.querySelector('.gn-details-time-series')).toBeFalsy();
    });

    it('should render TimeSeriesSettings when resource is an editable dataset supporting time', () => {
        const resource = {
            pk: 1,
            resource_type: 'dataset',
            perms: ['change_resourcebase'],
            attribute_set: [{ pk: 10, attribute: 'timestamp', attribute_type: 'xsd:dateTime' }],
            timeseries: { supports_time: true, enabled: false }
        };
        renderWithIntl(
            <DetailsData
                fields={resource.attribute_set}
                resource={resource}
                timeseriesLoading={false}
            />
        );

        expect(document.querySelector('.gn-details-time-series')).toBeTruthy();
    });
});
