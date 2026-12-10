const noopDecorator = () => () => {};

class DocumentBuilder {
  setTitle() { return this; }
  setDescription() { return this; }
  setVersion() { return this; }
  addBearerAuth() { return this; }
  addTag() { return this; }
  addServer() { return this; }
  build() { return {}; }
}

const baseExports = {
  DocumentBuilder,
  SwaggerModule: {
    createDocument: () => ({}),
    setup: () => {},
  },
  PartialType: (BaseClass) => {
    class PartialDto extends BaseClass {}
    return PartialDto;
  },
  PickType: (BaseClass) => {
    class PickDto extends BaseClass {}
    return PickDto;
  },
  OmitType: (BaseClass) => {
    class OmitDto extends BaseClass {}
    return OmitDto;
  },
  IntersectionType: (BaseClass) => {
    class IntersectionDto extends BaseClass {}
    return IntersectionDto;
  },
  getSchemaPath: (model) => `#/components/schemas/${model?.name || model}`,
  refs: () => [],
  ApiProperty: noopDecorator,
  ApiPropertyOptional: noopDecorator,
  ApiResponseProperty: noopDecorator,
  ApiHideProperty: noopDecorator,
  ApiTags: noopDecorator,
  ApiBearerAuth: noopDecorator,
  ApiBasicAuth: noopDecorator,
  ApiOAuth2: noopDecorator,
  ApiCookieAuth: noopDecorator,
  ApiSecurity: noopDecorator,
  ApiOperation: noopDecorator,
  ApiResponse: noopDecorator,
  ApiOkResponse: noopDecorator,
  ApiCreatedResponse: noopDecorator,
  ApiBadRequestResponse: noopDecorator,
  ApiUnauthorizedResponse: noopDecorator,
  ApiForbiddenResponse: noopDecorator,
  ApiNotFoundResponse: noopDecorator,
  ApiConflictResponse: noopDecorator,
  ApiInternalServerErrorResponse: noopDecorator,
  ApiParam: noopDecorator,
  ApiQuery: noopDecorator,
  ApiBody: noopDecorator,
  ApiHeader: noopDecorator,
  ApiHeaders: noopDecorator,
  ApiConsumes: noopDecorator,
  ApiProduces: noopDecorator,
  ApiExtraModels: noopDecorator,
  ApiExcludeEndpoint: noopDecorator,
  ApiExcludeController: noopDecorator,
};

module.exports = new Proxy(baseExports, {
  get(target, prop) {
    if (prop in target) return target[prop];
    if (typeof prop === 'string' && prop.startsWith('Api')) return noopDecorator;
    return target[prop];
  },
});