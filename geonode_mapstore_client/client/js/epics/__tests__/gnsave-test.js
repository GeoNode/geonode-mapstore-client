/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import MockAdapter from 'axios-mock-adapter';
import axios from '@mapstore/framework/libs/ajax';
import { testEpic } from '@mapstore/framework/epics/__tests__/epicTestUtils';
import {
    SAVING_RESOURCE,
    SAVE_SUCCESS,
    SAVE_ERROR,
    saveContent,
    saveDirectContent,
    SAVE_CONTENT
} from '@js/actions/gnsave';
import {
    RESET_GEO_LIMITS,
    SET_RESOURCE,
    SET_SELECTED_DATASET_PERMISSIONS,
    UPDATE_SINGLE_RESOURCE,
    UPDATE_RESOURCE_PROPERTIES
} from '@js/actions/gnresource';
import { SHOW_NOTIFICATION } from '@mapstore/framework/actions/notifications';
import {
    gnSaveContent,
    gnSaveDirectContent
} from '@js/epics/gnsave';
import {gnCheckSelectedDatasetPermissions, gnSetDatasetsPermissions} from '@js/epics';
import { SET_PERMISSION } from '@mapstore/framework/actions/featuregrid';
import { SET_EDIT_PERMISSION } from '@mapstore/framework/actions/styleeditor';
import { configureMap } from '@mapstore/framework/actions/config';

import { selectNode, addLayer } from '@mapstore/framework/actions/layers';
import { START_ASYNC_PROCESS } from '@js/actions/resourceservice';


let mockAxios;

describe('gnsave epics', () => {
    beforeEach(done => {
        global.__DEVTOOLS__ = true;
        mockAxios = new MockAdapter(axios);
        setTimeout(done);
    });
    afterEach(done => {
        delete global.__DEVTOOLS__;
        mockAxios.restore();
        setTimeout(done);
    });
    it('should create new map with success (gnSaveContent)', (done) => {
        const NUM_ACTIONS = 5;
        const metadata = {
            title: 'Title',
            description: 'Description',
            thumbnail: 'thumbnail.jpeg'
        };
        mockAxios.onPost().reply(() => [200, { map: {} }]);
        mockAxios.onPut().reply(() => [200, { output: {} }]);
        testEpic(
            gnSaveContent,
            NUM_ACTIONS,
            saveContent(undefined, metadata, false),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            SAVING_RESOURCE,
                            SAVE_SUCCESS,
                            SET_RESOURCE,
                            UPDATE_SINGLE_RESOURCE,
                            START_ASYNC_PROCESS
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            {
                gnresource: {
                    data: {
                        resource_type: "map"
                    },
                    isCompactPermissionsChanged: true,
                    compactPermissions: {
                        users: [],
                        organizations: [],
                        groups: []
                    }
                }
            }
        );
    });
    it('should update existing map with success (gnSaveContent)', (done) => {
        const NUM_ACTIONS = 5;
        const id = 1;
        const metadata = {
            title: 'Title',
            description: 'Description',
            thumbnail: 'thumbnail.jpeg'
        };
        mockAxios.onPatch().reply(() => [200, {}]);
        mockAxios.onPut().reply(() => [200, { output: {} }]);
        testEpic(
            gnSaveContent,
            NUM_ACTIONS,
            saveContent(id, metadata, false, false),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            SAVING_RESOURCE,
                            SAVE_SUCCESS,
                            SET_RESOURCE,
                            UPDATE_SINGLE_RESOURCE,
                            START_ASYNC_PROCESS
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            {
                gnresource: {
                    data: {
                        resource_type: "map"
                    },
                    isCompactPermissionsChanged: true,
                    compactPermissions: {
                        users: [],
                        organizations: [],
                        groups: []
                    }
                }
            }
        );
    });
    it('should skip permission update when permission is unchanged', (done) => {
        const NUM_ACTIONS = 4;
        const metadata = {
            title: 'Title',
            description: 'Description',
            thumbnail: 'thumbnail.jpeg'
        };
        mockAxios.onPost().reply(() => [200, { map: {} }]);
        mockAxios.onPut().reply(() => [200, { output: {} }]);
        testEpic(
            gnSaveContent,
            NUM_ACTIONS,
            saveContent(undefined, metadata, false),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            SAVING_RESOURCE,
                            SAVE_SUCCESS,
                            SET_RESOURCE,
                            UPDATE_SINGLE_RESOURCE
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            {
                gnresource: {
                    type: "map"
                }
            }
        );
    });
    it('should update existing map with success (gnSaveContent)', (done) => {
        const NUM_ACTIONS = 4;
        const id = 1;
        const metadata = {
            title: 'Title',
            description: 'Description',
            thumbnail: 'thumbnail.jpeg'
        };
        mockAxios.onPatch().reply(() => [200, {}]);
        testEpic(
            gnSaveContent,
            NUM_ACTIONS,
            saveContent(id, metadata, false, false),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            SAVING_RESOURCE,
                            SAVE_SUCCESS,
                            SET_RESOURCE,
                            UPDATE_SINGLE_RESOURCE
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            {
                gnresource: {
                    data: {
                        resource_type: "map"
                    },
                    isCompactPermissionsChanged: false,
                    compactPermissions: {
                        users: [],
                        organizations: [],
                        groups: []
                    }
                }
            }
        );
    });
    it("gnCheckSelectedDatasetPermissions should trigger permission actions for style and edit", (done) => {

        const NUM_ACTIONS = 3;
        testEpic(gnCheckSelectedDatasetPermissions,
            NUM_ACTIONS, selectNode(1, "layer"), (actions) => {
                try {
                    expect(actions.map(({type}) => type)).toEqual([SET_PERMISSION, SET_EDIT_PERMISSION, SET_SELECTED_DATASET_PERMISSIONS]);
                    done();
                } catch (error) {
                    done(error);
                }
            }, {layers: {flat: [{name: "testLayer", id: "test_id", perms: ['download_resourcebase']}], selected: ["test_id"]}});

    });

    it('test gnSetDatasetsPermissions trigger updateNode for MAP_CONFIG_LOADED', (done) => {
        mockAxios.onGet().reply(() => [200,
            {datasets: [{pk: 1, perms: ['change_dataset_style', 'change_dataset_data'], alternate: "testLayer"}]}]);
        const NUM_ACTIONS = 1;
        testEpic(gnSetDatasetsPermissions, NUM_ACTIONS, configureMap({map: {layers: [{name: "testLayer", id: "test_id", extendedParams: {pk: "1"}}]}}), (actions) => {
            try {
                expect(actions.map(({type}) => type)).toEqual(["UPDATE_NODE"]);
                done();
            } catch (error) {
                done(error);
            }
        },
        {layers: {flat: [{name: "testLayer", id: "test_id", extendedParams: {pk: "1"}, perms: ['download_resourcebase']}], selected: ["test_id"]}});
    });

    it('test gnSetDatasetsPermissions trigger updateNode for ADD_LAYER', (done) => {
        mockAxios.onGet().reply(() => [200,
            {datasets: [{pk: 1, perms: ['change_dataset_style', 'change_dataset_data'], alternate: "testLayer"}]}]);
        const NUM_ACTIONS = 1;
        testEpic(gnSetDatasetsPermissions, NUM_ACTIONS, addLayer({name: "testLayer", pk: "1", extendedParams: {pk: "1"}}), (actions) => {
            try {
                expect(actions.map(({type}) => type)).toEqual(["UPDATE_NODE"]);
                done();
            } catch (error) {
                done(error);
            }
        },
        {layers: {flat: [{name: "testLayer", id: "test_id", extendedParams: {pk: "1"}, perms: ['download_resourcebase']}], selected: ["test_id"]}});
    });

    it('test gnSetDatasetsPermissions updates all layers with the same pk for MAP_CONFIG_LOADED', (done) => {
        const perms = ['change_dataset_style', 'change_dataset_data'];
        mockAxios.onGet().reply(() => [200,
            {datasets: [{pk: 1, perms, alternate: "geonode:testLayer"}]}]);
        const NUM_ACTIONS = 2;
        testEpic(gnSetDatasetsPermissions, NUM_ACTIONS, configureMap({map: {layers: [
            {name: "testLayer", id: "test_id_1", extendedParams: {pk: "1"}},
            {name: "testLayer", id: "test_id_2", extendedParams: {pk: 1}},
            {name: "testLayer", id: "background_id", group: "background", extendedParams: {pk: "2"}}
        ]}}), (actions) => {
            try {
                expect(actions.map(({type}) => type)).toEqual(["UPDATE_NODE", "UPDATE_NODE"]);
                expect(actions.map(({node}) => node)).toEqual(["test_id_1", "test_id_2"]);
                expect(actions.map(({options}) => options.perms)).toEqual([perms, perms]);
                done();
            } catch (error) {
                done(error);
            }
        },
        {layers: {flat: [
            {name: "testLayer", id: "test_id_1", extendedParams: {pk: "1"}},
            {name: "testLayer", id: "test_id_2", extendedParams: {pk: 1}},
            {name: "testLayer", id: "background_id", group: "background", extendedParams: {pk: "2"}}
        ]}});
    });

    it('test gnSetDatasetsPermissions updates all layers with the same pk for ADD_LAYER', (done) => {
        const perms = ['change_dataset_style', 'change_dataset_data'];
        mockAxios.onGet().reply(() => [200,
            {datasets: [{pk: 1, perms, alternate: "geonode:testLayer"}]}]);
        const NUM_ACTIONS = 2;
        testEpic(gnSetDatasetsPermissions, NUM_ACTIONS, addLayer({name: "testLayer", id: "test_id_2", extendedParams: {pk: "1"}}), (actions) => {
            try {
                expect(actions.map(({type}) => type)).toEqual(["UPDATE_NODE", "UPDATE_NODE"]);
                expect(actions.map(({node}) => node)).toEqual(["test_id_1", "test_id_2"]);
                expect(actions.map(({options}) => options.perms)).toEqual([perms, perms]);
                done();
            } catch (error) {
                done(error);
            }
        },
        {layers: {flat: [
            {name: "testLayer", id: "test_id_1", extendedParams: {pk: "1"}, perms},
            {name: "testLayer", id: "test_id_2", extendedParams: {pk: "1"}}
        ]}});
    });

    it('should trigger saveResource (gnSaveDirectContent)', (done) => {
        const NUM_ACTIONS = 3;
        const pk = 1;
        const resource = {
            'id': pk,
            'title': 'Map',
            'abstract': 'Description',
            'thumbnail_url': 'thumbnail.jpeg'
        };
        mockAxios.onGet(new RegExp(`resources/${pk}`))
            .reply(200, {resource});
        testEpic(
            gnSaveDirectContent,
            NUM_ACTIONS,
            saveDirectContent(),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            SAVING_RESOURCE,
                            SAVE_CONTENT,
                            RESET_GEO_LIMITS
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            {map: {info: {id: pk}}}
        );
    });

    it('should skip GeoServer style update for flatgeobuf save', (done) => {
        const NUM_ACTIONS = 4;
        const id = 1;
        const metadata = {
            name: 'Remote FGB',
            description: 'Description'
        };
        mockAxios.onPatch(new RegExp(`resources/${id}`)).reply(() => [200, { resource: { pk: id } }]);

        testEpic(
            gnSaveContent,
            NUM_ACTIONS,
            saveContent(id, metadata, false, false),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            SAVING_RESOURCE,
                            SAVE_SUCCESS,
                            SET_RESOURCE,
                            UPDATE_SINGLE_RESOURCE
                        ]);
                    expect(mockAxios.history.get.length).toBe(0);
                    expect(mockAxios.history.patch.length).toBe(1);
                    expect(mockAxios.history.patch[0].url).toContain(`/api/v2/resources/${id}`);
                } catch (e) {
                    done(e);
                    return;
                }
                done();
            },
            {
                gnresource: {
                    data: {
                        pk: id,
                        title: 'Remote FGB',
                        resource_type: 'dataset',
                        subtype: 'flatgeobuf'
                    },
                    initialResource: {
                        resource_type: 'dataset',
                        subtype: 'flatgeobuf',
                        default_style: {
                            name: 'old_style'
                        }
                    }
                },
                map: {
                    present: {}
                },
                layers: {
                    flat: [{
                        id: 'layer-1',
                        type: 'flatgeobuf',
                        style: 'new_style',
                        availableStyles: [{ name: 'new_style', title: 'New Style' }]
                    }],
                    selected: ['layer-1']
                }
            }
        );
    });
    it('should update timeseries and layer dimensions on dataset save', (done) => {
        const id = 1;
        const editedTimeseries = { supports_time: true, enabled: true, attribute: 2, presentation: 'LIST' };
        const initialTimeseries = { supports_time: true, enabled: false };
        mockAxios.onPatch(new RegExp(`datasets/${id}`)).reply(() => [200, {
            dataset: { pk: id, data: { layerSettings: { dimensions: [{ name: 'time' }] } } }
        }]);
        mockAxios.onPut(new RegExp(`datasets/${id}/timeseries`)).reply(() => [200, {}]);

        testEpic(
            gnSaveContent,
            5,
            saveContent(id, { title: 'Dataset' }, false, false),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type)).toEqual([
                        SAVING_RESOURCE,
                        SAVE_SUCCESS,
                        SET_RESOURCE,
                        UPDATE_SINGLE_RESOURCE,
                        'UPDATE_NODE'
                    ]);
                    expect(mockAxios.history.put.length).toBe(1);
                    expect(JSON.parse(mockAxios.history.put[0].data)).toEqual({
                        enabled: true,
                        attribute: 2,
                        presentation: 'LIST'
                    });
                    done();
                } catch (e) {
                    done(e);
                }
            },
            {
                gnresource: {
                    data: {
                        pk: id,
                        resource_type: 'dataset',
                        subtype: 'vector',
                        timeseries: editedTimeseries,
                        attribute_set: [{ pk: 2, attribute: 'time_col' }]
                    },
                    initialResource: {
                        resource_type: 'dataset',
                        subtype: 'vector',
                        timeseries: initialTimeseries
                    }
                },
                map: { present: {} },
                layers: {
                    flat: [{ id: 'layer-1', pk: id, type: 'wms' }],
                    selected: ['layer-1']
                }
            }
        );
    });
    it('should keep timeseries dirty and notify when timeseries update fails after dataset save', (done) => {
        const id = 1;
        const editedTimeseries = { supports_time: true, enabled: true, attribute: 2, presentation: 'LIST' };
        const initialTimeseries = { supports_time: true, enabled: false };
        mockAxios.onPatch(new RegExp(`datasets/${id}`)).reply(() => [200, { dataset: { pk: id } }]);
        mockAxios.onPut(new RegExp(`datasets/${id}/timeseries`)).reply(() => [500, { detail: 'GeoServer error' }]);

        testEpic(
            gnSaveContent,
            6,
            saveContent(id, { title: 'Dataset' }, false, false),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type)).toEqual([
                        SAVING_RESOURCE,
                        SAVE_ERROR,
                        SET_RESOURCE,
                        UPDATE_RESOURCE_PROPERTIES,
                        SHOW_NOTIFICATION,
                        UPDATE_SINGLE_RESOURCE
                    ]);
                    expect(actions[2].data.timeseries).toEqual(initialTimeseries);
                    expect(actions[3].properties.timeseries).toEqual(editedTimeseries);
                    expect(actions[4].level).toBe('error');
                    done();
                } catch (e) {
                    done(e);
                }
            },
            {
                gnresource: {
                    data: {
                        pk: id,
                        resource_type: 'dataset',
                        subtype: 'vector',
                        timeseries: editedTimeseries,
                        attribute_set: [{ pk: 2, attribute: 'time_col' }]
                    },
                    initialResource: {
                        resource_type: 'dataset',
                        subtype: 'vector',
                        timeseries: initialTimeseries
                    }
                },
                map: { present: {} },
                layers: {
                    flat: [{ id: 'layer-1', pk: id, type: 'wms' }],
                    selected: ['layer-1']
                }
            }
        );
    });
});
