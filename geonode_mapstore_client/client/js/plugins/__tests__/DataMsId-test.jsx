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
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router';

import ResourceCard from '@mapstore/framework/plugins/ResourcesCatalog/components/ResourceCard';
import DetailsToolbar from '@js/plugins/ResourceDetails/components/DetailsToolbar';
import Favorites from '@js/plugins/Favorites/containers/Favorites';
import DeleteResource from '@js/plugins/DeleteResource';
import DownloadResource from '@js/plugins/DownloadResource';
import SaveAs from '@js/plugins/SaveAs';
import Save from '@js/plugins/Save';
import ResourceDetails from '@js/plugins/ResourceDetails/ResourceDetails';

/**
 * data-ms-id convention: config objects and custom components use the camelCase `dataMsId` prop,
 * the final native html element must render the `data-ms-id` attribute (never `datamsid`).
 */
describe('data-ms-id convention in plugins', () => {
    const user = { pk: 1, name: 'admin', role: 'ADMIN', perms: ['add_resource'] };
    const resource = {
        id: 7,
        pk: 7,
        resource_type: 'dataset',
        title: 'Resource',
        is_copyable: true,
        sourcetype: 'LOCAL',
        favorite: false,
        perms: ['view_resourcebase', 'change_resourcebase', 'delete_resourcebase', 'download_resourcebase', 'copy_resourcebase'],
        download_urls: [{ url: 'http://example.org/download', ajax_safe: true, 'default': true }],
        dataset_ows_url: 'http://example.org/ows',
        '@extras': {
            status: {
                items: [{ type: 'icon', glyph: 'info-circle', tooltipId: 'gnviewer.pendingApproval', dataMsId: 'resource-status-pending' }]
            }
        }
    };
    const state = {
        security: { user },
        gnresource: { data: resource, permissions: { canEdit: true }, params: { pk: '7' }, isNew: false },
        resourceservice: { processes: [] },
        controls: {},
        map: { present: { info: { canEdit: true } } }
    };
    const store = createStore((s = state) => s, state);

    // createPlugin returns { <Name>Plugin: component with the containers assigned, reducers, epics }
    const getPlugin = (module) => module[Object.keys(module).find(key => key.endsWith('Plugin'))];
    const getIds = (node) => Array.from(node.querySelectorAll('[data-ms-id]')).map(element => element.getAttribute('data-ms-id'));
    const getInvalidAttributes = (node) => node.innerHTML.match(/\s(datamsid|cardmsidprefix)=/gi) || [];

    let container;
    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
    });
    afterEach(() => {
        ReactDOM.unmountComponentAtNode(container);
        document.body.removeChild(container);
    });

    const render = (element) => ReactDOM.render(
        <Provider store={store}>
            <MemoryRouter>{element}</MemoryRouter>
        </Provider>,
        container
    );

    it('resource card buttons and options derive the ids from cardMsIdPrefix', () => {
        const buttons = [{
            name: 'Favorites',
            Component: (props) => <Favorites {...props} user={user} resource={resource} location={{ search: '' }} />
        }];
        const options = [
            { name: 'details', Component: getPlugin(ResourceDetails).ResourcesGrid.Component },
            { name: 'delete', Component: getPlugin(DeleteResource).ResourcesGrid.Component },
            { name: 'clone', Component: getPlugin(SaveAs).ResourcesGrid.Component },
            { name: 'download', Component: getPlugin(DownloadResource).ResourcesGrid.Component }
        ];
        render(
            <ResourceCard
                data={resource}
                layoutCardsStyle="grid"
                buttons={buttons}
                options={options}
                metadata={[{ path: 'title', target: 'header' }]}
            />
        );
        const ids = getIds(container);
        [
            'resource-card-7-favorite',
            'resource-card-7-details',
            'resource-card-7-delete',
            'resource-card-7-clone',
            'resource-card-7-download'
        ].forEach(id => expect(ids).toInclude(id));
        expect(getInvalidAttributes(container)).toEqual([]);
    });

    it('details toolbar renders the ids of status, download and copy items', () => {
        const items = [{ name: 'DownloadResource', Component: getPlugin(DownloadResource).ResourceDetails.Component }];
        render(<DetailsToolbar resource={resource} items={items} />);
        const ids = getIds(container);
        [
            'resource-status-pending',
            'dataset-view-sidepanel-btn-download',
            'dataset-view-sidepanel-btn-copy-url',
            'dataset-view-sidepanel-btn-copy-ogc'
        ].forEach(id => expect(ids).toInclude(id));
        expect(getInvalidAttributes(container)).toEqual([]);
    });

    it('download button prefers the configured dataMsId over the card prefix', () => {
        const DownloadButton = getPlugin(DownloadResource).ResourceDetails.Component;
        render(<DownloadButton dataMsId="custom-download" cardMsIdPrefix="resource-card-7" />);
        expect(getIds(container)).toEqual(['custom-download']);
        expect(getInvalidAttributes(container)).toEqual([]);
    });

    it('save as button uses the configured dataMsId and falls back to the default one', () => {
        const SaveAsButton = getPlugin(SaveAs).ActionNavbar[0].Component;
        render(<SaveAsButton dataMsId="dataset-view-navbar-resource-save-as" />);
        expect(getIds(container)).toEqual(['dataset-view-navbar-resource-save-as']);
        ReactDOM.unmountComponentAtNode(container);
        render(<SaveAsButton />);
        expect(getIds(container)).toEqual(['btn-save-as']);
    });

    it('navbar buttons render the configured dataMsId as data-ms-id', () => {
        const NavbarButton = ({ dataMsId }) => <button data-ms-id={dataMsId} />;
        const [DetailsButton, ShareButton] = getPlugin(ResourceDetails).ActionNavbar.map(item => item.Component);
        const DeleteButton = getPlugin(DeleteResource).ActionNavbar.Component;
        const SaveButton = getPlugin(Save).ActionNavbar.Component;
        render(<DetailsButton component={NavbarButton} dataMsId="dataset-view-navbar-details" />);
        expect(getIds(container)).toEqual(['dataset-view-navbar-details']);
        ReactDOM.unmountComponentAtNode(container);
        render(<ShareButton dataMsId="dataset-view-navbar-share" />);
        expect(getIds(container)).toEqual(['dataset-view-navbar-share']);
        ReactDOM.unmountComponentAtNode(container);
        render(<DeleteButton dataMsId="dataset-view-navbar-resource-delete" />);
        expect(getIds(container)).toEqual(['dataset-view-navbar-resource-delete']);
        ReactDOM.unmountComponentAtNode(container);
        render(<SaveButton dataMsId="dataset-view-navbar-resource-save" />);
        expect(getIds(container)).toEqual(['dataset-view-navbar-resource-save']);
    });
});
