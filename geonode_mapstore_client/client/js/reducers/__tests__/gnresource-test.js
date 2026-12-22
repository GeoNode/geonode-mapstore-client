/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import gnresource from '@js/reducers/gnresource';
import {
    resourceLoading,
    setResource,
    resourceError,
    updateResourceProperties,
    setResourceType,
    setResourceId,
    setResourcePermissions,
    editThumbnailResource,
    setResourceThumbnail,
    enableMapThumbnailViewer,
    setMapViewerLinkedResource,
    loadingDatasetTimeSeries,
    setDatasetTimeSeries
} from '@js/actions/gnresource';

describe('gnresource reducer', () => {
    it('should test resourceLoading', () => {
        const state = gnresource({}, resourceLoading());
        expect(state).toEqual({
            loading: true
        });
    });
    it('should test setResource', () => {
        let resource = {
            'pk': 1,
            'title': 'Title',
            'abstract': 'Description',
            'thumbnail_url': 'thumbnail.jpeg'
        };
        const state = gnresource({}, setResource(resource));
        expect(state).toEqual({
            error: null,
            isNew: false,
            data: resource,
            loading: false,
            initialResource: resource
        });
    });
    it('should test resourceError', () => {
        const error = {};
        const state = gnresource({}, resourceError(error));
        expect(state).toEqual({
            data: null,
            error,
            loading: false,
            initialResource: null
        });
    });
    it('should test updateResourceProperties', () => {
        const properties = {
            title: 'New title'
        };
        const state = gnresource({ data: {
            'pk': 1,
            'title': 'Title',
            'abstract': 'Description',
            'thumbnail_url': 'thumbnail.jpeg'
        } }, updateResourceProperties(properties));
        expect(state).toEqual({
            data: {
                'pk': 1,
                'title': 'New title',
                'abstract': 'Description',
                'thumbnail_url': 'thumbnail.jpeg'
            }
        });
    });
    it('should test setResourceType', () => {
        const resourceType = 'map';
        const state = gnresource({}, setResourceType(resourceType));
        expect(state).toEqual({
            type: resourceType
        });
    });
    it('should test setResourceId', () => {
        const id = 1;
        const state = gnresource({}, setResourceId(id));
        expect(state).toEqual({
            id
        });
    });
    it('should test setResourcePermissions', () => {
        const permissions = {
            canEdit: true,
            canView: true
        };
        const state = gnresource({}, setResourcePermissions(permissions));
        expect(state).toEqual({
            permissions
        });
    });

    it('should test editThumbnailResource', () => {
        const state = gnresource({}, editThumbnailResource('test.url', true));

        expect(state).toEqual({
            data: {
                thumbnail_url: 'test.url',
                thumbnailChanged: true
            }
        });
    });

    it('should test setResourceThumbnail', () => {
        const state = gnresource({}, setResourceThumbnail());

        expect(state).toEqual({
            data: {
                updatingThumbnail: true
            }
        });
    });

    it('should test enableMapThumbnailViewer', () => {
        const state = gnresource({}, enableMapThumbnailViewer(true));

        expect(state).toEqual({
            showMapThumbnail: true
        });
    });
    it('test setViewerLinkedResource', () => {
        const state = gnresource({}, setMapViewerLinkedResource({id: "test"}));

        expect(state).toEqual({
            viewerLinkedResource: {
                id: "test"
            }
        });
    });
    it('should handle loadingDatasetTimeSeries and setDatasetTimeSeries', () => {
        const loadingState = gnresource({}, loadingDatasetTimeSeries(true));
        expect(loadingState.timeseriesLoading).toBe(true);

        const timeseries = { supports_time: true, enabled: true, attribute: 5 };
        const state = gnresource({
            initialResource: { pk: 1 },
            data: { pk: 1 },
            timeseriesLoading: true
        }, setDatasetTimeSeries(timeseries, 1));

        expect(state.timeseriesLoading).toBe(false);
        expect(state.data.timeseries).toEqual(timeseries);
        expect(state.initialResource.timeseries).toEqual(timeseries);

        const staleState = gnresource(state, setDatasetTimeSeries({ supports_time: false }, 99));
        expect(staleState).toBe(state);
    });
    it('should preserve timeseries and timeseriesLoading on same-resource reload and clear on different pk or error', () => {
        const sameResourceState = gnresource({
            initialResource: { pk: 1, timeseries: { supports_time: true, enabled: false } },
            data: { pk: 1, timeseries: { supports_time: true, enabled: true } },
            timeseriesLoading: true
        }, setResource({ pk: 1, title: 'Reloaded' }));
        expect(sameResourceState.timeseriesLoading).toBe(true);
        expect(sameResourceState.data.timeseries).toEqual({ supports_time: true, enabled: true });
        expect(sameResourceState.initialResource.timeseries).toEqual({ supports_time: true, enabled: false });

        const newResourceState = gnresource(sameResourceState, setResource({ pk: 2, title: 'Other' }));
        expect(newResourceState.timeseriesLoading).toBe(undefined);
        expect(newResourceState.data.timeseries).toBe(undefined);
        expect(newResourceState.initialResource.timeseries).toBe(undefined);

        const errorState = gnresource({
            data: { pk: 1 },
            timeseriesLoading: true
        }, resourceError('err'));
        expect(errorState.timeseriesLoading).toBe(undefined);
    });
});
