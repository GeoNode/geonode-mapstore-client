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
import IsoDownload from '@js/plugins/downloads/IsoDownload';
import Operation from '@js/plugins/Operation';
import ResourceDetails from '@js/plugins/ResourceDetails/ResourceDetails';
import MetadataEditor from '@js/plugins/MetadataEditor';
import MetadataViewer from '@js/plugins/MetadataEditor/MetadataViewer';
import metadataTemplates from '@js/plugins/MetadataEditor/components/_templates';
import MetadataUpdateButton from '@js/plugins/MetadataEditor/containers/MetadataUpdateButton';
import TextareaWidget from '@js/plugins/MetadataEditor/components/_widgets/TextareaWidget';
import Autocomplete from '@js/plugins/MetadataEditor/components/Autocomplete';
import ActionNavbar from '@js/plugins/ActionNavbar';
import { FilterLayerActionButton, LayerDownloadActionButton } from '@js/plugins/ActionNavbar/buttons';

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
    const metadataState = {
        ...state,
        metadata: {
            resource: {
                ...resource,
                detail_url: '/catalogue/#/dataset/7',
                perms: [...resource.perms, 'change_resourcebase_metadata']
            }
        }
    };
    const metadataStore = createStore((s = metadataState) => s, metadataState);

    // createPlugin returns { <Name>Plugin: component with the containers assigned, reducers, epics }
    const getPlugin = (module) => module[Object.keys(module).find(key => key.endsWith('Plugin'))];
    const getIds = (node) => Array.from(node.querySelectorAll('[data-ms-id]')).map(element => element.getAttribute('data-ms-id'));
    const getInvalidAttributes = (node) => node.innerHTML.match(/\s(datamsid|cardmsidprefix)=/gi) || [];

    let container;
    beforeEach(() => {
        global.__DEVTOOLS__ = true;
        container = document.createElement('div');
        document.body.appendChild(container);
    });
    afterEach(() => {
        ReactDOM.unmountComponentAtNode(container);
        document.body.removeChild(container);
        delete global.__DEVTOOLS__;
    });

    const render = (element, testStore = store) => ReactDOM.render(
        <Provider store={testStore}>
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

    it('navbar buttons fall back to the default ids when dataMsId is not configured', () => {
        const SaveButton = getPlugin(Save).ActionNavbar.Component;
        const PreviewButton = getPlugin(MetadataViewer).ActionNavbar.Component;
        render(<SaveButton />);
        expect(getIds(container)).toEqual(['save-button']);
        ReactDOM.unmountComponentAtNode(container);
        render(<PreviewButton />);
        expect(getIds(container)).toEqual(['metadata-edit-view']);
        ReactDOM.unmountComponentAtNode(container);
        render(<PreviewButton dataMsId="custom-metadata-view" />);
        expect(getIds(container)).toEqual(['custom-metadata-view']);
        expect(getInvalidAttributes(container)).toEqual([]);
    });

    it('iso download and operation buttons render the configured dataMsId', () => {
        const IsoButton = getPlugin(IsoDownload).ActionNavbar.Component;
        const OperationButton = getPlugin(Operation).ActionNavbar.Component;
        render(<IsoButton dataMsId="dataset-view-navbar-iso" />);
        expect(getIds(container)).toEqual(['dataset-view-navbar-iso']);
        ReactDOM.unmountComponentAtNode(container);
        render(<OperationButton id="upload" labelId="gnviewer.upload" dataMsId="dataset-view-navbar-upload" />);
        expect(getIds(container)).toEqual(['dataset-view-navbar-upload']);
        expect(getInvalidAttributes(container)).toEqual([]);
    });

    it('details toolbar button prefers the configured dataMsId and falls back to the glyph', () => {
        const createItem = (name, props) => ({
            name,
            Component: ({ component: ToolbarButton }) => <ToolbarButton labelId="gnviewer.save" {...props} />
        });
        const items = [
            createItem('Fallback', { glyph: 'floppy-disk' }),
            createItem('Configured', { glyph: 'floppy-disk', dataMsId: 'custom-toolbar-button' }),
            createItem('Unknown', { glyph: 'star' })
        ];
        render(<DetailsToolbar resource={{ ...resource, dataset_ows_url: undefined, '@extras': undefined }} items={items} />);
        expect(getIds(container)).toEqual([
            'dataset-view-sidepanel-btn-download',
            'custom-toolbar-button',
            'dataset-view-sidepanel-btn-copy-url'
        ]);
        // the item without any id renders no attribute at all
        expect(container.querySelectorAll('button').length).toBe(4);
        expect(getInvalidAttributes(container)).toEqual([]);
    });

    it('metadata editor templates and widgets render the data-ms-id attributes', () => {
        const { ButtonTemplates, FieldTemplate } = metadataTemplates;
        render(
            <div>
                <ButtonTemplates.AddButton />
                <ButtonTemplates.MoveUpButton />
                <ButtonTemplates.MoveDownButton />
                <ButtonTemplates.RemoveButton />
                <FieldTemplate
                    id="root_title"
                    classNames="form-group"
                    schema={{ type: 'string' }}
                    label="Title"
                    displayLabel
                    registry={{ templates: {} }}
                    uiSchema={{}}>
                    <TextareaWidget id="root_title" options={{}} value="" onChange={() => {}} />
                </FieldTemplate>
                <Autocomplete
                    id="root_keywords"
                    title="Keywords"
                    value={[]}
                    loadOptions={() => Promise.resolve({ results: [], isNextPageAvailable: false })}
                />
                <MetadataUpdateButton />
            </div>
        );
        const ids = getIds(container);
        [
            'metadata-edit-array-add',
            'metadata-edit-array-move-up',
            'metadata-edit-array-move-down',
            'metadata-edit-array-remove',
            'root_title-wrapper',
            'root_title-label',
            'root_title-widget',
            'root_keywords-group',
            'root_keywords-label',
            'metadata-edit-update'
        ].forEach(id => expect(ids).toInclude(id));
        // the label of the autocomplete targets the select input, the group div only carries the data-ms-id
        expect(container.querySelector('label[for="root_keywords"]')).toExist();
        expect(container.querySelector('#root_keywords').tagName).toBe('INPUT');
        expect(getInvalidAttributes(container)).toEqual([]);
    });

    it('metadata editor navbar buttons render the update and back ids', () => {
        const [UpdateButton, BackToButton] = getPlugin(MetadataEditor).ActionNavbar.map(item => item.Component);
        render(<div><UpdateButton /><BackToButton /></div>, metadataStore);
        expect(getIds(container)).toEqual(['metadata-edit-update', 'metadata-edit-back']);
        expect(getInvalidAttributes(container)).toEqual([]);
    });

    it('action navbar passes the configured dataMsId through the MapStore menu to the native elements', () => {
        const ActionNavbarPlugin = getPlugin(ActionNavbar);
        const navbarState = {
            ...state,
            layers: { flat: [{ id: 'layer01', search: { type: 'wfs', url: '/geoserver/wfs' } }], selected: ['layer01'] }
        };
        const items = [
            { name: 'ResourceDetailsButton', Component: getPlugin(ResourceDetails).ActionNavbar[0].Component },
            { name: 'Save', Component: getPlugin(Save).ActionNavbar.Component },
            { name: 'DeleteResource', Component: getPlugin(DeleteResource).ActionNavbar.Component },
            { name: 'LayerDownload', Component: LayerDownloadActionButton },
            { name: 'FilterLayer', Component: FilterLayerActionButton }
        ];
        // same item types as the dataset_viewer ActionNavbar configuration in localConfig.json:
        // root plugin items get the menuItemComponent, plugin items inside a dropdown are rendered without it
        const leftMenuItems = [
            { type: 'plugin', name: 'ResourceDetailsButton', dataMsId: 'dataset-view-navbar-properties' },
            {
                type: 'dropdown',
                labelId: 'gnviewer.resource',
                dataMsId: 'dataset-view-navbar-resource',
                items: [
                    { type: 'plugin', name: 'Save', dataMsId: 'dataset-view-navbar-resource-save' },
                    { type: 'plugin', name: 'DeleteResource', dataMsId: 'dataset-view-navbar-resource-delete' },
                    { type: 'link', labelId: 'gnviewer.viewData', href: '#/view-data', dataMsId: 'dataset-view-navbar-view-data' }
                ]
            },
            { type: 'plugin', name: 'LayerDownload', dataMsId: 'dataset-view-navbar-download-export' },
            { type: 'plugin', name: 'FilterLayer', dataMsId: 'dataset-view-navbar-filter' },
            { type: 'link', labelId: 'gnviewer.createMap', href: '#/create-map', dataMsId: 'dataset-view-navbar-createmap' }
        ];
        render(
            <ActionNavbarPlugin items={items} leftMenuItems={leftMenuItems} rightMenuItems={[]} />,
            createStore((s = navbarState) => s, navbarState)
        );
        const expectedTagNames = {
            'dataset-view-navbar': 'DIV',
            'dataset-view-navbar-properties': 'BUTTON',
            'dataset-view-navbar-resource': 'BUTTON',
            'dataset-view-navbar-resource-save': 'BUTTON',
            'dataset-view-navbar-resource-delete': 'BUTTON',
            'dataset-view-navbar-view-data': 'A',
            'dataset-view-navbar-download-export': 'BUTTON',
            'dataset-view-navbar-filter': 'BUTTON',
            'dataset-view-navbar-createmap': 'A'
        };
        expect(getIds(container).sort()).toEqual(Object.keys(expectedTagNames).sort());
        Object.keys(expectedTagNames).forEach((id) => {
            expect(container.querySelector(`[data-ms-id="${id}"]`).tagName).toBe(expectedTagNames[id]);
        });
        expect(getInvalidAttributes(container)).toEqual([]);
    });
});
